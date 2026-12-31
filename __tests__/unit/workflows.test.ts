/** @jest-environment node */
// The GitHub workflows: exact versions of actions, and only the rights a job uses
const { readdirSync, readFileSync } = require('fs');
const { parse } = require('yaml');

const folder = '.github/workflows';
const names: string[] = readdirSync(folder).filter((name: string) =>
  /\.ya?ml$/.test(name),
);
const text = (name: string): string =>
  readFileSync(`${folder}/${name}`, 'utf8');

type Permissions = Record<string, string> | string | undefined;
type Job = { permissions?: Permissions; steps?: { with?: object }[] };
type Workflow = { permissions?: Permissions; jobs: Record<string, Job> };
const workflow = (name: string): Workflow => parse(text(name));

// The versions the workflows used before they were set to commits
const versions: Record<string, RegExp> = {
  'actions/checkout': /^v4(\.|$)/,
  'actions/setup-node': /^v4(\.|$)/,
  'actions/setup-java': /^v4(\.|$)/,
  'actions/upload-artifact': /^v4(\.|$)/,
  'actions/download-artifact': /^v4(\.|$)/,
  'android-actions/setup-android': /^v3(\.|$)/,
  'softprops/action-gh-release': /^v2(\.|$)/,
  'google/osv-scanner-action/.github/workflows/osv-scanner-reusable-pr.yml':
    /^v2\.7\.0$/,
};

const uses = names.flatMap(name =>
  text(name)
    .split('\n')
    .filter(line => /^\s*(- )?uses:/.test(line))
    .map(line => ({ name, line: line.trim().replace(/^- /, '') })),
);

describe('actions', () => {
  it.each(Object.keys(versions))(
    '%s is set to an exact commit, with its version in a comment',
    action => {
      const found = uses.filter(use => use.line.includes(` ${action}@`));
      expect(found.length).toBeGreaterThan(0);
      for (const { name, line } of found) {
        const pin = /@([0-9a-f]{40}) # (\S+)$/.exec(line);
        expect({ name, line, pinned: !!pin }).toMatchObject({ pinned: true });
        expect(pin![2]).toMatch(versions[action]);
      }
    },
  );

  it('are all known here, each with one commit', () => {
    const commits: Record<string, Set<string>> = {};
    for (const { line } of uses) {
      const [, action, ref] = /uses: ([^@]+)@(\S+)/.exec(line)!;
      expect(Object.keys(versions)).toContain(action);
      (commits[action] ??= new Set()).add(ref);
    }
    for (const refs of Object.values(commits)) {
      expect(refs.size).toBe(1);
    }
  });
});

describe('rights', () => {
  const writes = (permissions: Permissions) =>
    typeof permissions === 'string'
      ? permissions === 'write-all'
      : permissions?.contents === 'write';

  it.each(names)('%s says which rights its jobs get', name => {
    const { permissions, jobs } = workflow(name);
    for (const job of Object.values(jobs)) {
      expect(job.permissions ?? permissions).toBeDefined();
    }
    expect(Object.values(permissions ?? {})).not.toContain('write');
    expect(permissions).not.toBe('write-all');
  });

  it('only lets the job that makes the release write to the repository', () => {
    const writers = names.flatMap(name => {
      const { permissions, jobs } = workflow(name);
      return Object.entries(jobs)
        .filter(([, job]) => writes(job.permissions ?? permissions))
        .map(([id]) => `${name} ${id}`);
    });
    expect(writers).toEqual(['release.yml release']);
  });
});

describe('release', () => {
  it('builds without a cache that another run could have filled', () => {
    for (const job of Object.values(workflow('release.yml').jobs)) {
      for (const step of job.steps ?? []) {
        expect(Object.keys(step.with ?? {})).not.toContain('cache');
      }
    }
    expect(text('release.yml')).not.toContain('actions/cache');
    // setup-node can turn caching on by itself, so say no
    const release = text('release.yml');
    expect(release.match(/package-manager-cache: false/g)).toHaveLength(
      release.match(/uses: actions\/setup-node@/g)!.length,
    );
  });
});
