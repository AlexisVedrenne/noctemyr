import { computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEditor } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';

export interface ToolbarAction {
  icon: string;
  label: string;
  active: () => boolean | undefined;
  command: () => void;
}

/**
 * TipTap editor (StarterKit, HTML content) + the formatting toolbar actions shared by the
 * rich text fields (journal, map pins, lore, timeline, game system rules). The host keeps its
 * own template and styles; the editor is destroyed with the component.
 */
export function useRichTextEditor(opts: {
  content?: string;
  /** Adds H1 / H2 buttons. */
  headings?: boolean;
  /** Material Design Icons names instead of Material Icons. */
  mdiIcons?: boolean;
  spellcheck?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
} = {}) {
  const { t } = useI18n();

  const editor = useEditor({
    extensions: [StarterKit],
    content: opts.content ?? '',
    editorProps: {
      attributes: {
        class: 'tiptap-content',
        ...(opts.spellcheck === false ? { spellcheck: 'false' } : {}),
      },
    },
    ...(opts.onFocus ? { onFocus: opts.onFocus } : {}),
    ...(opts.onBlur ? { onBlur: opts.onBlur } : {}),
  });

  const chain = () => editor.value?.chain().focus();
  const icon = (material: string, mdi: string) => (opts.mdiIcons ? mdi : material);

  const toolbarActions = computed<ToolbarAction[]>(() => [
    { icon: icon('format_bold', 'mdi-format-bold'), label: t('lore.editor.toolbar.bold'),
      active: () => editor.value?.isActive('bold'), command: () => chain()?.toggleBold().run() },
    { icon: icon('format_italic', 'mdi-format-italic'), label: t('lore.editor.toolbar.italic'),
      active: () => editor.value?.isActive('italic'), command: () => chain()?.toggleItalic().run() },
    ...(opts.headings
      ? [
          { icon: icon('title', 'mdi-format-header-1'), label: t('lore.editor.toolbar.h1'),
            active: () => editor.value?.isActive('heading', { level: 1 }), command: () => chain()?.toggleHeading({ level: 1 }).run() },
          { icon: icon('text_fields', 'mdi-format-header-2'), label: t('lore.editor.toolbar.h2'),
            active: () => editor.value?.isActive('heading', { level: 2 }), command: () => chain()?.toggleHeading({ level: 2 }).run() },
        ]
      : []),
    { icon: icon('format_list_bulleted', 'mdi-format-list-bulleted'), label: t('lore.editor.toolbar.list'),
      active: () => editor.value?.isActive('bulletList'), command: () => chain()?.toggleBulletList().run() },
    { icon: icon('format_list_numbered', 'mdi-format-list-numbered'), label: t('lore.editor.toolbar.orderedList'),
      active: () => editor.value?.isActive('orderedList'), command: () => chain()?.toggleOrderedList().run() },
    { icon: icon('format_quote', 'mdi-format-quote-close'), label: t('lore.editor.toolbar.blockquote'),
      active: () => editor.value?.isActive('blockquote'), command: () => chain()?.toggleBlockquote().run() },
    { icon: icon('horizontal_rule', 'mdi-minus'), label: t('lore.editor.toolbar.hr'),
      active: () => false, command: () => chain()?.setHorizontalRule().run() },
  ]);

  onBeforeUnmount(() => editor.value?.destroy());

  return { editor, toolbarActions };
}
