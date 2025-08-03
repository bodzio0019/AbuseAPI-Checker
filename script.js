document.getElementById('ipForm').addEventListener('submit', function (e) {
    e.preventDefault();

    const iplist = document.getElementById('iplist').value;
    const resultsDiv = document.getElementById('results');
    const rateInfo = document.getElementById('rateInfo');
    const blockCode = document.getElementById('blockCode');

    resultsDiv.innerHTML = 'Sprawdzam...';
    rateInfo.style.display = 'none';
    blockCode.textContent = '';

    fetch('check.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ iplist })
    })
    .then(res => res.json())
    .then(data => {
        resultsDiv.innerHTML = '';

        if (data.rate) {
            rateInfo.innerHTML = `Pozostało: <strong>${data.rate.remaining} / ${data.rate.limit}</strong> zapytań dzisiaj`;
            rateInfo.style.display = 'block';
        }

        if (data.results && data.results.length > 0) {
            const table = document.createElement('table');

            const thead = document.createElement('thead');
            const headerRow = document.createElement('tr');
            ['','Ilość', 'IP', 'Wynik', 'Kraj', 'Zgłoszenia', 'Host', 'ISP', 'Szczegóły'].forEach(text => {
                const th = document.createElement('th');
                th.textContent = text;
                headerRow.appendChild(th);
            });
            thead.appendChild(headerRow);
            table.appendChild(thead);

            const tbody = document.createElement('tbody');

            data.results.forEach((row) => {
                const tr = document.createElement('tr');

                if (row.score === 'błąd') {
                    tr.style.color = 'gray';
                } else if (row.score >= 80) {
                    tr.style.color = 'red';
                    tr.style.fontWeight = 'bold';
                } else if (row.score >= 30) {
                    tr.style.color = 'orange';
                } else {
                    tr.style.color = 'green';
                }

                const tdCheckbox = document.createElement('td');
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.dataset.ip = row.ip;
                checkbox.title = 'Zaznacz, aby zablokować to IP';
                checkbox.addEventListener('change', updateBlockCode);
                tdCheckbox.appendChild(checkbox);
                tr.appendChild(tdCheckbox);

                const hostnames = (row.raw?.hostnames || []).join(', ') || '-';
                const isp = row.raw?.isp || '-';

                const cells = [
                    row.count,
                    row.ip,
                    row.score + '%',
                    row.country,
                    row.totalReports,
                    hostnames,
                    isp
                ];

                cells.forEach(text => {
                    const td = document.createElement('td');
                    td.textContent = text;
                    tr.appendChild(td);
                });

                const tdDetails = document.createElement('td');
                const icon = document.createElement('span');
                icon.className = 'tooltip';
                icon.textContent = '🔍';

                const tooltipContent = document.createElement('div');
                tooltipContent.className = 'tooltip-content';
                tooltipContent.innerHTML = formatTooltip(row.raw);

                icon.appendChild(tooltipContent);
                tdDetails.appendChild(icon);
                tr.appendChild(tdDetails);

                tbody.appendChild(tr);
            });

            table.appendChild(tbody);
            resultsDiv.appendChild(table);
        } else {
            resultsDiv.innerHTML = 'Brak wyników.';
        }
    })
    .catch(err => {
        resultsDiv.innerHTML = 'Wystąpił błąd.';
        console.error(err);
    });
});

function updateBlockCode() {
    const checkedBoxes = document.querySelectorAll('#results input[type=checkbox]:checked');
    const ips = Array.from(checkedBoxes).map(cb => cb.dataset.ip);

    if (ips.length === 0) {
        document.getElementById('blockCode').textContent = '# Zaznacz IP po lewej';
        return;
    }

    let blockText = 'Order allow,deny\n';

    ips.forEach(ip => {
        blockText += `Deny from ${ip}\n`;
    });

    blockText += 'Allow from all\n';

    document.getElementById('blockCode').textContent = blockText;
}

function formatTooltip(data) {
    if (!data || typeof data !== 'object') return 'Brak danych';

    const fields = [
        ['ipAddress', 'IP'],
        ['countryCode', 'Kraj'],
        ['domain', 'Domena'],
        ['hostnames', 'Hosty'],
        ['abuseConfidenceScore', 'Wynik (%)'],
        ['totalReports', 'Liczba zgłoszeń'],
        ['numDistinctUsers', 'Użytkownicy zgłaszający'],
        ['lastReportedAt', 'Ostatnie zgłoszenie'],
        ['usageType', 'Typ użycia'],
        ['isp', 'ISP'],
        ['isPublic', 'Publiczne IP'],
        ['isWhitelisted', 'Na białej liście'],
    ];

    return fields.map(([key, label]) => {
        let value = data[key];

        if (Array.isArray(value)) value = value.join(', ');
        else if (typeof value === 'boolean') value = value ? 'tak' : 'nie';
        else if (value === null || value === undefined || value === '') value = '-';

        return `<strong>${label}:</strong> ${value}`;
    }).join('<br>');
}

document.getElementById('blockCode').textContent = '# Zaznacz IP po lewej';

