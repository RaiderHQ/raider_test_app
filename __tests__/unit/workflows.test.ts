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

// The commits of the versions the workflows used before they were set to
// commits, as looked up in each action's own repository (ticket T-060)
const pins: Record<string, { commit: string; version: string }> = {
  'actions/checkout': {
    commit: '11d5960a326750d5838078e36cf38b85af677262',
    version: 'v4.4.0',
  },
  'actions/download-artifact': {
    commit: 'd3f86a106a0bac45b974a628896c90dbdf5c8093',
    version: 'v4.3.0',
  },
  'actions/setup-java': {
    commit: 'cf277c60eb25467037889841efdb72551f06f6c3',
    version: 'v4.9.1',
  },
  'actions/setup-node': {
    commit: '49933ea5288caeca8642d1e84afbd3f7d6820020',
    version: 'v4.4.0',
  },
  'actions/upload-artifact': {
    commit: 'ea165f8d65b6e75b540449e92b4886f43607fa02',
    version: 'v4.6.2',
  },
  'android-actions/setup-android': {
    commit: '9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407',
    version: 'v3.2.2',
  },
  'softprops/action-gh-release': {
    commit: '3bb12739c298aeb8a4eeaf626c5b8d85266b0e65',
    version: 'v2.6.2',
  },
  'google/osv-scanner-action/.github/workflows/osv-scanner-reusable-pr.yml': {
    commit: 'b1d267aea5211fa648d9d442fa64b90dbdcbdd36',
    version: 'v2.7.0',
  },
};
const versions = pins;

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
        expect(pin![1]).toBe(versions[action].commit);
        expect(pin![2]).toBe(versions[action].version);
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
    // setup-node v4 ignores this input (only v5 has it), but the factory's
    // zizmor check reports cache-poisoning on a release without it
    const release = text('release.yml');
    expect(release.match(/package-manager-cache: false/g)).toHaveLength(
      release.match(/uses: actions\/setup-node@/g)!.length,
    );
  });
});
