/- Read SubVerso's own serialized module using the very same library that wrote it.
   Emit only what the reader needs. Offsets in this file count UTF-8 bytes. -/
import SubVerso.Module
open Lean SubVerso.Highlighting

structure Scan where
  source : String := ""
  tokens : Array Json := #[]
  errors : Array String := #[]

def tokenData (t : Token) (atByte : Nat) : Json :=
  let details : List (String × Json) := match t.kind with
    | .const n sig _ d _ => [("name", toString n), ("type", sig), ("def", d)]
    | .anonCtor n sig _ _ => [("name", toString n), ("type", sig)]
    | .var id ty _ => [("type", ty), ("localId", toString id.name)]
    | .keyword (some n) _ _ => [("name", toString n)]
    | .withType ty | .wildcard ty _ => [("type", ty)]
    | .num (some ty) _ => [("type", ty)]
    | _ => []
  Json.mkObj ([("start", toJson atByte), ("text", t.content), ("kind", t.kind.cssClass)] ++ details)

partial def readCode (x : Highlighted) : StateM Scan Unit := do
  match x with
  | .seq xs => for y in xs do readCode y
  | .text t | .unparsed t => modify fun s => {s with source := s.source ++ t}
  | .token t => modify fun s =>
    {s with source := s.source ++ t.content, tokens := s.tokens.push (tokenData t s.source.utf8ByteSize)}
  | .tactics _ _ _ y => readCode y
  | .span info y =>
    for (severity, msg) in info do
      if severity == .error then modify fun s => {s with errors := s.errors.push msg.toString}
    readCode y
  | .point severity msg =>
    if severity == .error then modify fun s => {s with errors := s.errors.push msg.toString}

def main (files : List String) : IO Unit := do
  for file in files do
    let json ← IO.ofExcept <| Json.parse (← IO.FS.readFile file)
    let mod ← IO.ofExcept <| SubVerso.Module.Module.fromJson? json
    let (_, result) := (mod.items.forM fun item => readCode item.code).run {}
    let output := Json.mkObj [("source", result.source), ("tokens", toJson result.tokens),
      ("errors", toJson result.errors)]
    IO.FS.writeFile (file ++ ".reading") output.compress
