// Turns page-weight measurements into Markdown for a pull request comment
// or a job summary.
//
//   node weight/report.mjs pr <static.json> <loads.json> <out.md>
//   node weight/report.mjs deploy <deploy.json> <out.md>
//
// In pr mode the exit code is 2 when a limit is exceeded.
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';

// Two builds of the same commit differ by 0 bytes uncompressed and at most
// 0.4 KB on the wire per route (CDN compression), so the per-route JS from
// the build manifest is the one number that fails a check. Page loads vary
// with the feed (prefetched routes, images, ads) and are reported only.
export const ROUTE_JS_LIMIT = 10 * 1024;
export const MAX_OPERATION_REPEATS = 3;

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const delta = (bytes) =>
  `${bytes > 0 ? '+' : bytes < 0 ? '−' : '±'}${(Math.abs(bytes) / 1024).toFixed(1)} KB`;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const sum = (totals) =>
  Object.values(totals).reduce(
    (acc, { wire, raw }) => ({ wire: acc.wire + wire, raw: acc.raw + raw }),
    { wire: 0, raw: 0 },
  );
const pathOf = (url) => new URL(url).pathname;

const repeatedOperations = (load) =>
  Object.entries(load.operations)
    .filter(([, count]) => count > MAX_OPERATION_REPEATS)
    .map(([name, count]) => `\`${name}\` ×${count}`);

const oversizedTable = (images, title) => {
  const unique = [
    ...new Map(images.map((image) => [image.src, image])).values(),
  ];
  return [
    `<details><summary>${title} (${unique.length})</summary>`,
    '',
    '| Image | Page | Downloaded width | Width drawn | Wire |',
    '| --- | --- | ---: | ---: | ---: |',
    ...unique
      .sort((a, b) => b.wire - a.wire)
      .slice(0, 10)
      .map(
        ({ src, page, naturalWidth, neededWidth, wire }) =>
          `| ${src.length > 90 ? `${src.slice(0, 90)}…` : src} | \`${page}\` | ${naturalWidth}px | ${neededWidth}px | ${kb(wire)} |`,
      ),
    '',
    '</details>',
    '',
  ].join('\n');
};

const prReport = (staticFile, loadsFile) => {
  const { baseline, head, gated, note } = readJson(staticFile);
  // Page loads only inform, so a run whose loads failed still reports the
  // manifest diff.
  const loads = existsSync(loadsFile)
    ? readJson(loadsFile)
    : { baseline: [], head: [] };
  const failures = [];
  const lines = ['<!-- page-weight -->', '### Page weight', ''];
  if (note) {
    lines.push(`> ${note}`, '');
  }

  const routes = Object.keys(head)
    .map((route) => {
      const before = baseline[route];
      const after = head[route];
      return {
        route,
        before,
        after,
        js: after.js.wire - (before?.js.wire ?? 0),
        jsRaw: after.js.raw - (before?.js.raw ?? 0),
        css: after.css.wire - (before?.css.wire ?? 0),
      };
    })
    .filter(({ js, css }) => Math.abs(js) >= 1024 || Math.abs(css) >= 1024)
    .sort((a, b) => Math.abs(b.js) - Math.abs(a.js));

  lines.push(
    '**JS and CSS each route loads before it renders** (wire is what the browser downloads, raw is what it parses)',
    '',
  );
  if (routes.length === 0) {
    lines.push('No route changed by 1 KB or more.', '');
  } else {
    lines.push(
      '| Route | JS wire | Δ wire | Δ raw | Δ CSS wire |',
      '| --- | ---: | ---: | ---: | ---: |',
    );
    routes.slice(0, 25).forEach(({ route, after, js, jsRaw, css, before }) => {
      lines.push(
        `| \`${route}\`${before ? '' : ' (new)'} | ${kb(after.js.wire)} | ${delta(js)} | ${delta(jsRaw)} | ${delta(css)} |`,
      );
      if (js > ROUTE_JS_LIMIT) {
        failures.push(`\`${route}\` loads ${delta(js)} of JS`);
      }
    });
    if (routes.length > 25) {
      lines.push('', `…and ${routes.length - 25} more routes.`);
    }
    lines.push('');
  }

  lines.push(
    '**Logged-out page loads at 1440x900**, lazy chunks and prefetched routes included. Not enforced: Next.js runs the chunks of the routes linked from what is in view, so the same deployment can differ between loads by the routes its feed links to.',
    '',
  );
  if (loads.head.length === 0) {
    lines.push(
      process.env.HAS_PREVIEW_DOMAIN === 'false'
        ? 'Skipped: this run has no access to the secrets that assign a preview domain.'
        : 'The page loads did not finish; the job log has the error.',
    );
  } else {
    lines.push(
      '| Page | First-party JS | Δ JS wire | Δ JS raw | Δ CSS | Δ images | Δ API data | Δ requests | Δ third party |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    );
    loads.head.forEach((after, index) => {
      const before = loads.baseline[index];
      const diff = (kind) =>
        after.firstParty[kind].wire - before.firstParty[kind].wire;
      lines.push(
        `| \`${pathOf(after.url)}\` | ${kb(after.firstParty.js.wire)} | ${delta(diff('js'))} | ${delta(after.firstParty.js.raw - before.firstParty.js.raw)} | ${delta(diff('css'))} | ${delta(diff('image'))} | ${delta(diff('api'))} | ${after.requests - before.requests} | ${delta(sum(after.thirdParty).wire - sum(before.thirdParty).wire)} |`,
      );
    });
  }
  lines.push('');

  // The runtime chunks (_app, main, webpack) get a new hash on every
  // deployment, so a file only counts as new when nothing of the same name
  // and uncompressed size was loaded before.
  const sameFile = (file, raw) =>
    `${file.replace(/-[0-9a-f]{16,}\.js$/, '')}:${raw}`;
  const added = loads.head.flatMap((after, index) => {
    const before = new Set(
      Object.entries(loads.baseline[index].scripts).flatMap(
        ([file, { raw }]) => [file, sameFile(file, raw)],
      ),
    );
    return Object.entries(after.scripts)
      .filter(
        ([file, { raw }]) =>
          !before.has(file) && !before.has(sameFile(file, raw)),
      )
      .map(([file, size]) => ({ file, page: pathOf(after.url), ...size }));
  });
  const largest = [...new Map(added.map((item) => [item.file, item])).values()]
    .sort((a, b) => b.wire - a.wire)
    .slice(0, 10);
  if (largest.length > 0) {
    lines.push(
      '<details><summary>Largest JS files the baseline does not load</summary>',
      '',
      '| File | Page | Wire | Raw |',
      '| --- | --- | ---: | ---: |',
      ...largest.map(
        ({ file, page, wire, raw }) =>
          `| \`${file.split('/').pop()}\` | \`${page}\` | ${kb(wire)} | ${kb(raw)} |`,
      ),
      '',
      '</details>',
      '',
    );
  }

  const oversized = loads.head.flatMap((load) =>
    (load.oversizedImages ?? []).map((image) => ({
      ...image,
      page: pathOf(load.url),
    })),
  );
  if (oversized.length > 0) {
    lines.push(
      oversizedTable(
        oversized,
        'Images downloaded at more than twice the width drawn',
      ),
    );
  }

  const repeated = loads.head
    .map((load) => [pathOf(load.url), repeatedOperations(load)])
    .filter(([, ops]) => ops.length > 0);
  if (repeated.length > 0) {
    lines.push(
      `**GraphQL operations sent more than ${MAX_OPERATION_REPEATS} times in one load:** ${repeated.map(([page, ops]) => `\`${page}\` ${ops.join(', ')}`).join('; ')}`,
      '',
    );
  }

  if (failures.length > 0) {
    const listed =
      failures.length > 5
        ? `${failures.slice(0, 5).join(', ')} and ${failures.length - 5} more`
        : failures.join(', ');
    lines.push(
      gated
        ? `**Over the ${kb(ROUTE_JS_LIMIT)} JS limit:** ${listed}. If the growth is intended, add the \`page-weight-approved\` label, which reruns this check.`
        : `**Over the ${kb(ROUTE_JS_LIMIT)} JS limit:** ${listed}. Not enforced while the comparison includes other changes; update the branch from main for a clean diff.`,
      '',
    );
  }

  return { markdown: lines.join('\n'), failed: gated && failures.length > 0 };
};

const deployReport = (deployFile) => {
  const loads = readJson(deployFile);
  const lines = [
    '### Page weight',
    '',
    '| Page | Viewport | Requests | JS files | JS wire / raw | CSS wire / raw | Images wire | API data wire / raw | Third party wire |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  const warnings = [];
  loads.forEach((load) => {
    const { js, css, image, api } = load.firstParty;
    const page = `${pathOf(load.url)}${load.loggedIn ? ' (logged in)' : ''}`;
    lines.push(
      `| \`${page}\` | ${load.viewport} | ${load.requests} | ${js.count} | ${kb(js.wire)} / ${kb(js.raw)} | ${kb(css.wire)} / ${kb(css.raw)} | ${kb(image.wire)} | ${kb(api.wire)} / ${kb(api.raw)} | ${kb(sum(load.thirdParty).wire)} |`,
    );
    const repeated = repeatedOperations(load);
    if (repeated.length > 0) {
      warnings.push(`${page} at ${load.viewport}: ${repeated.join(', ')}`);
    }
  });
  lines.push('', '<details><summary>GraphQL operations per load</summary>', '');
  loads.forEach((load) => {
    lines.push(
      `- \`${pathOf(load.url)}\`${load.loggedIn ? ' (logged in)' : ''} ${load.viewport}: ${Object.entries(
        load.operations,
      )
        .sort(([, a], [, b]) => b - a)
        .map(([name, count]) => `${name} ×${count}`)
        .join(', ')}`,
    );
  });
  lines.push('', '</details>', '');
  const oversized = loads.flatMap((load) =>
    (load.oversizedImages ?? []).map((image) => ({
      ...image,
      page: `${pathOf(load.url)} ${load.viewport}`,
    })),
  );
  if (oversized.length > 0) {
    lines.push(
      oversizedTable(
        oversized,
        'Images downloaded at more than twice the width drawn',
      ),
    );
  }
  if (warnings.length > 0) {
    lines.push(
      `**GraphQL operations sent more than ${MAX_OPERATION_REPEATS} times in one load:**`,
      ...warnings.map((warning) => `- ${warning}`),
      '',
    );
  }
  return { markdown: lines.join('\n'), warnings };
};

const [mode, ...args] = process.argv.slice(2);
if (mode === 'pr') {
  const [staticFile, loadsFile, out] = args;
  const { markdown, failed } = prReport(staticFile, loadsFile);
  writeFileSync(out, markdown);
  process.exitCode = failed ? 2 : 0;
} else if (mode === 'deploy') {
  const [deployFile, out] = args;
  const { markdown, warnings } = deployReport(deployFile);
  writeFileSync(out, markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  }
  warnings.forEach((warning) =>
    console.log(`::warning title=Repeated GraphQL operation::${warning}`),
  );
} else {
  console.error('Usage: report.mjs pr|deploy ...');
  process.exitCode = 1;
}
