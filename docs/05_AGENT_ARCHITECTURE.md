# Agent architecture

The agents are stages of one workflow, not separate products:

Release Commander → Flight Recorder → Production Investigator → TimeShift → ProofPatch → Verification → Engineering Memory.

Each agent contract documents purpose, typed input, tools, typed output, evidence references, failure recovery, and human approval requirements. Agents may propose actions; only the user can approve code or operational changes.

