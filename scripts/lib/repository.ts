// Which GitHub repository a checkout belongs to, as owner/name. Only Node built-ins: some checks run with nothing installed.
import { execFileSync } from 'node:child_process';

/** The repository as owner/name, from a GitHub address; empty for another one. */
export const githubName = (url: string): string =>
  /github\.com[:/]+([^/]+\/[^/]+?)(?:\.git)?\/?$/i.exec(url.trim())?.[1] ?? '';

export const sameRepository = (one: string, other: string): boolean =>
  one.toLowerCase() === other.toLowerCase();

/** The repository `origin` points at; empty when there is no origin, or it is not on GitHub. */
export function originName(root: string): string {
  try {
    return githubName(
      execFileSync('git', ['remote', 'get-url', 'origin'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    );
  } catch {
    return '';
  }
}
