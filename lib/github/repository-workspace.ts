export function repositoryWorkspaceName(fullName: string) {
  return fullName.trim().slice(0, 80) || "GitHub repository";
}

export function repositoryWorkspaceSlug(repositoryId: string) {
  return `repo-${repositoryId.replace(/[^0-9a-z]/gi, "").toLowerCase()}`.slice(0, 63);
}

export function repositoryProjectSlug(name: string, repositoryId: string) {
  const normalized = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
  return normalized || `repo-${repositoryId.slice(-12)}`;
}
