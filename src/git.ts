import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export interface GitPullResult {
  isGitRepo: boolean;
  attempted: boolean;
  success: boolean;
  message: string;
}

export function isGitRepository(directory: string): boolean {
  return fs.existsSync(path.join(directory, ".git"));
}

export function pullLatestIfGit(directory: string, autoPull: boolean): GitPullResult {
  const isGitRepo = isGitRepository(directory);
  if (!isGitRepo) {
    return { isGitRepo, attempted: false, success: true, message: "Not a git repository." };
  }

  if (!autoPull) {
    return { isGitRepo, attempted: false, success: true, message: "Auto pull disabled." };
  }

  try {
    const output = execFileSync("git", ["-C", directory, "pull", "--ff-only"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    });
    return {
      isGitRepo,
      attempted: true,
      success: true,
      message: output.trim() || "Already up to date."
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      isGitRepo,
      attempted: true,
      success: false,
      message
    };
  }
}
