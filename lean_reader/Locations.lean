/- Look up declaration ranges in a built Mathlib environment. -/
import Mathlib
open Lean
run_cmd do
  let some input ← IO.getEnv "LEAN_READER_NAMES" | throwError "Missing name list"
  for spelling in (← IO.FS.readFile input).splitOn "\n" do
    let n := spelling.toName
    unless (← getEnv).contains n do continue
    let some modName ← findModuleOf? n | continue
    let some ranges ← findDeclarationRanges? n | continue
    IO.println s!"source\t{spelling}\t{modName}\t{ranges.selectionRange.pos.line}"
