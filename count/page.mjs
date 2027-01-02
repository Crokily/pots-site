const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const date = (day) => shortDate.format(new Date(day));

export function page(days, rows) {
  const [today, yesterday, previous] = days;
  const totals = Object.fromEntries(days.map(day => [day, 0]));
  const versions = new Map();
  for (const { day, version, count } of rows) {
    totals[day] += count;
    if (day !== yesterday && day !== today) continue;
    const counts = versions.get(version) ?? { version, yesterday: 0, today: 0 };
    if (day === yesterday) counts.yesterday = count;
    else counts.today = count;
    versions.set(version, counts);
  }

  const change = totals[yesterday] - totals[previous];
  const comparison = change === 0 ? 'same as' : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than`;
  const week = days.slice(1).reverse();
  const peak = Math.max(1, ...week.map(day => totals[day]));
  const bars = week.map(day => `<li>
        <time datetime="${day}">${date(day)}</time>
        <span style="width:${100 * totals[day] / peak}%"></span>
        <b>${totals[day]}</b>
      </li>`).join('');
  const breakdown = [...versions.values()]
    .sort((a, b) => b.yesterday - a.yesterday || b.today - a.today)
    .map(v => `<tr><th scope="row">${v.version}</th><td>${v.yesterday}</td><td>${v.today}</td></tr>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daily count · Pots</title>
<link rel="icon" href="/assets/pots-logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="/home.css">
<link rel="stylesheet" href="/pages.css">
<link rel="stylesheet" href="/count.css">
</head>
<body>
<div class="sky" aria-hidden="true"><i class="sky-dawn"></i></div>
<main>
  <a class="brand" href="/" aria-label="Pots home"><span class="pots"></span><span class="brand-word">Pots</span></a>
  <h1><strong>${totals[yesterday]}</strong> Pots ran yesterday</h1>
  <p><time datetime="${yesterday}">${date(yesterday)} ${yesterday.slice(0, 4)} UTC</time> · ${comparison} ${date(previous)}</p>
  <div class="figures">
    <section class="panel">
      <h2>Last 7 days</h2>
      <ol>${bars}</ol>
    </section>
    <section class="panel">
      <h2>Versions</h2>
      ${breakdown ? `<table>
        <thead><tr><th>Version</th><th>Yesterday</th><th>Today so far</th></tr></thead>
        <tbody>${breakdown}</tbody>
      </table>` : '<p>No versions reported yesterday or today.</p>'}
    </section>
  </div>
  <p class="note">Each count is one Pots that ran that day, however many bots it runs. A Pots sends only its version number, once a day (UTC); we keep the day, the version and the count, and save no IP addresses. Pots 0.9.17 and older do not send it, and anyone can turn it off (<a href="https://github.com/Crokily/pi-durable-bot#daily-count">how</a>).</p>
</main>
</body>
</html>`;
}
