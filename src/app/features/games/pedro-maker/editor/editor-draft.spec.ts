import { clearEditorDraft, loadEditorDraft, saveEditorDraft } from './editor-draft';
import { changeFinalCount, createStarterLevel, type EditorLevel } from './editor-state';

describe('Rascunho do editor de fases', () => {
  let counter: number;
  let starter: EditorLevel;

  beforeEach(() => {
    counter = 0;
    starter = createStarterLevel('Minha fase', 'vale', () => {
      counter += 1;
      return `peca-${counter}`;
    });
    clearEditorDraft();
  });

  afterEach(() => clearEditorDraft());

  it('guarda a escolha de dois finais', () => {
    saveEditorDraft({ levelId: null, level: changeFinalCount(starter, 2) });

    expect(loadEditorDraft(null)?.level.finalCount).toBe(2);
  });

  it('sem a escolha de dois finais, o rascunho volta sem ela', () => {
    saveEditorDraft({ levelId: null, level: starter });

    const draft = loadEditorDraft(null);

    expect(draft).not.toBeNull();
    expect('finalCount' in (draft?.level ?? {})).toBeFalse();
  });

  it('um valor estranho guardado no aparelho não vira escolha de finais', () => {
    localStorage.setItem('pedro-maker:rascunho-do-editor', JSON.stringify({ levelId: null, level: { ...starter, finalCount: 7 } }));

    const draft = loadEditorDraft(null);

    expect(draft).not.toBeNull();
    expect('finalCount' in (draft?.level ?? {})).toBeFalse();
  });
});
