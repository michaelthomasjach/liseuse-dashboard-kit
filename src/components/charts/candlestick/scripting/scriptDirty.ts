import type { ScriptDef } from "../interfaces/ScriptDef.interface";
import type { ScriptDraft } from "../hooks/useScriptingState";

/** Whether a script has edits that have not been committed. A draft entry exists only while
 *  something has been typed, so this is normally just a lookup; the comparison covers the case
 *  where an edit was typed and then undone back to the saved text, which should stop counting
 *  as unsaved. */
export function isScriptDirty(script: ScriptDef, draft: ScriptDraft | undefined): boolean {
  return draft !== undefined && (draft.code !== script.code || JSON.stringify(draft.files) !== JSON.stringify(script.files ?? []));
}

/** Scripts whose unsaved edits closing the editor window would throw away, in list order. */
export function unsavedScripts(scripts: ScriptDef[], drafts: Record<string, ScriptDraft>): ScriptDef[] {
  return scripts.filter((s) => isScriptDirty(s, drafts[s.id]));
}
