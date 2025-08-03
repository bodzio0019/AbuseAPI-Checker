<?php
header('Content-Type: application/json');

$input = json_decode(file_get_contents('php://input'), true);

$config = require 'key.php';
$apiKey = $config['abuseipdb_key'];

$results = [];
$remaining = null;
$limit = null;

if (!empty($input['iplist'])) {
    $lines = explode("\n", trim($input['iplist']));

    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '') continue;

        $count = null;
        $ip = null;

        // Format: 123 1.2.3.4
        if (preg_match('/^\s*(\d+)\s+([\d\.]+)\s*$/', $line, $matches)) {
            $count = $matches[1];
            $ip = $matches[2];
        }
        // Format: 123 1.2.3.4 - ... (rozszerzony)
        elseif (preg_match('/^\s*(\d+)\s+([\d\.]+)\s+\-/', $line, $matches)) {
            $count = $matches[1];
            $ip = $matches[2];
        } else {
            // Niepasujący format – pomiń lub dodaj błąd
            continue;
        }

        if (!filter_var($ip, FILTER_VALIDATE_IP)) {
            $results[] = ['count' => $count, 'ip' => $ip, 'score' => 'błąd'];
            continue;
        }

        $url = "https://api.abuseipdb.com/api/v2/check?ipAddress=$ip&maxAgeInDays=90";

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HEADER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            "Key: $apiKey",
            "Accept: application/json"
        ]);

        $response = curl_exec($ch);
        if ($response === false) {
            $results[] = ['count' => $count, 'ip' => $ip, 'score' => 'błąd'];
            continue;
        }

        $header_size = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        $headers_raw = substr($response, 0, $header_size);
        $body = substr($response, $header_size);
        curl_close($ch);

        if (preg_match('/X-RateLimit-Limit:\s*(\d+)/i', $headers_raw, $m1)) {
            $limit = $m1[1];
        }
        if (preg_match('/X-RateLimit-Remaining:\s*(\d+)/i', $headers_raw, $m2)) {
            $remaining = $m2[1];
        }

        $data = json_decode($body, true);

        if (!isset($data['data'])) {
            $results[] = [
                'count' => $count,
                'ip' => $ip,
                'score' => 'błąd',
                'country' => '-',
                'totalReports' => '-',
                'lastReportedAt' => '-'
            ];
            continue;
        }

        $results[] = [
            'count' => $count,
            'ip' => $ip,
            'score' => $data['data']['abuseConfidenceScore'] ?? 'błąd',
            'country' => $data['data']['countryCode'] ?? '-',
            'totalReports' => $data['data']['totalReports'] ?? 0,
            'lastReportedAt' => $data['data']['lastReportedAt'] ?? 'brak',
            'raw' => $data['data']
        ];
    }
}

echo json_encode([
    'results' => $results,
    'rate' => [
        'remaining' => $remaining,
        'limit' => $limit
    ]
]);
