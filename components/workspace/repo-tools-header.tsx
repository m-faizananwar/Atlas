import { ScanSearch, Cloud, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Term } from "@/components/ui/term";

/**
 * The three repository tools were arriving as unexplained stacked panels. A
 * first-time operator could not tell whether they were alternatives, a
 * sequence, or unrelated features.
 *
 * This states the shape once: they are three points on the same timeline —
 * before a failure, at a failure, and before a deployment — and every one of
 * them stops at a proposal a human approves.
 */
export function RepoToolsHeader() {
  const tools = [
    { icon: ScanSearch, term: "Release Commander", when: "Before it breaks", what: "Find the fragility first" },
    { icon: ShieldCheck, term: "ProofPatch", when: "After it breaks", what: "Prove the fix on real code" },
    { icon: Cloud, term: "Infrastructure Architect", when: "Before you deploy", what: "Review the plan, then apply it yourself" },
  ];
  return (
    <Card className="mb-4 p-5">
      <Eyebrow>Working on your repository</Eyebrow>
      <p className="text-muted-foreground mt-2 text-[13px] leading-relaxed">
        Three tools, one rule: Atlas proposes and you decide. Nothing below
        changes your repository or your infrastructure without you.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {tools.map((tool) => (
          <div key={tool.term} className="border-border rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <tool.icon className="text-signal size-4 shrink-0" />
              <p className="text-[13px] font-medium">
                <Term name={tool.term} />
              </p>
            </div>
            <p className="text-muted-foreground mt-1.5 font-mono text-[10px] tracking-wider uppercase">
              {tool.when}
            </p>
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{tool.what}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
