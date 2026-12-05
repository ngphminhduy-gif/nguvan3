import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  FormattedFieldValue,
  InlineTextRun,
  InlineTextSize,
  TrangVanColorKey
} from '../types/survey';
import {
  getCharWarningState,
  runsToPlainText,
  sanitizePlainText,
  TRANG_VAN_COLOR_MAP
} from '../utils/slideOverrides';

interface EditableTextProps {
  value: string;
  formatted?: FormattedFieldValue;
  editMode: boolean;
  dark?: boolean;
  maxLength: number;
  singleLine?: boolean;
  allowFormat?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  onSelectField?: () => void;
  onCommit: (nextPlainText: string, nextFormatted: FormattedFieldValue) => void;
  /** Optional animated/custom children when not in editMode and no custom inline formatting was applied */
  children?: React.ReactNode;
}

function getRunColorHex(color: TrangVanColorKey | undefined, dark: boolean): string | undefined {
  if (!color || color === 'default') return undefined;
  const entry = TRANG_VAN_COLOR_MAP[color];
  return dark ? entry.darkHex : entry.lightHex;
}

function getRunSizeEm(size: InlineTextSize | undefined): string | undefined {
  if (size === 'sm') return '0.84em';
  if (size === 'lg') return '1.18em';
  return undefined;
}

export const FormattedTextView: React.FC<{
  value: string;
  formatted?: FormattedFieldValue;
  dark?: boolean;
  className?: string;
}> = ({ value, formatted, dark = false, className = '' }) => {
  const alignClass =
    formatted?.align === 'center'
      ? 'text-center'
      : formatted?.align === 'left'
        ? 'text-left'
        : '';

  const runs = formatted?.runs && formatted.runs.length > 0 ? formatted.runs : [{ text: value }];

  return (
    <span className={`${alignClass} ${className}`}>
      {runs.map((run, idx) => {
        const colorHex = getRunColorHex(run.color, dark);
        const fontSize = getRunSizeEm(run.size);
        const style: React.CSSProperties = {
          ...(colorHex ? { color: colorHex } : {}),
          ...(fontSize ? { fontSize } : {})
        };
        let content: React.ReactNode = run.text;
        if (run.italic) content = <em>{content}</em>;
        if (run.bold) content = <strong className="font-extrabold">{content}</strong>;
        return (
          <span key={idx} style={style}>
            {content}
          </span>
        );
      })}
    </span>
  );
};

function populateEditorDom(
  container: HTMLElement,
  runs: InlineTextRun[],
  dark: boolean
): void {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
  for (const run of runs) {
    const hasFormat =
      Boolean(run.bold) ||
      Boolean(run.italic) ||
      (run.color && run.color !== 'default') ||
      (run.size && run.size !== 'md');

    if (!hasFormat) {
      container.appendChild(document.createTextNode(run.text));
      continue;
    }

    const span = document.createElement('span');
    if (run.bold) {
      span.dataset.tvBold = '1';
      span.style.fontWeight = '800';
    }
    if (run.italic) {
      span.dataset.tvItalic = '1';
      span.style.fontStyle = 'italic';
    }
    if (run.color && run.color !== 'default') {
      span.dataset.tvColor = run.color;
      const hex = getRunColorHex(run.color, dark);
      if (hex) span.style.color = hex;
    }
    if (run.size && run.size !== 'md') {
      span.dataset.tvSize = run.size;
      const em = getRunSizeEm(run.size);
      if (em) span.style.fontSize = em;
    }
    span.textContent = run.text;
    container.appendChild(span);
  }
}

interface InheritedAttrs {
  bold?: boolean;
  italic?: boolean;
  color?: TrangVanColorKey;
  size?: InlineTextSize;
}

function extractRunsFromDom(
  root: HTMLElement,
  maxLength: number
): { plainText: string; runs: InlineTextRun[] } {
  const rawRuns: InlineTextRun[] = [];

  const walk = (node: Node, inherited: InheritedAttrs) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      if (text) {
        rawRuns.push({
          text,
          ...(inherited.bold ? { bold: true } : {}),
          ...(inherited.italic ? { italic: true } : {}),
          ...(inherited.color && inherited.color !== 'default' ? { color: inherited.color } : {}),
          ...(inherited.size && inherited.size !== 'md' ? { size: inherited.size } : {})
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.tagName === 'BR') {
      rawRuns.push({ text: '\n', ...inherited });
      return;
    }

    const nextAttrs: InheritedAttrs = { ...inherited };
    if (el.dataset.tvBold === '1' || el.tagName === 'B' || el.tagName === 'STRONG') {
      nextAttrs.bold = true;
    }
    if (el.dataset.tvItalic === '1' || el.tagName === 'I' || el.tagName === 'EM') {
      nextAttrs.italic = true;
    }
    if (el.dataset.tvColor) {
      nextAttrs.color = el.dataset.tvColor as TrangVanColorKey;
    }
    if (el.dataset.tvSize) {
      nextAttrs.size = el.dataset.tvSize as InlineTextSize;
    }

    el.childNodes.forEach((child) => walk(child, nextAttrs));
  };

  root.childNodes.forEach((child) => walk(child, {}));

  // Merge adjacent runs with identical formatting and enforce plain text sanitization + maxLength
  const merged: InlineTextRun[] = [];
  let remaining = maxLength;

  for (const r of rawRuns) {
    if (remaining <= 0) break;
    const cleanText = sanitizePlainText(r.text, remaining);
    if (!cleanText) continue;
    remaining -= cleanText.length;

    const prev = merged[merged.length - 1];
    if (
      prev &&
      Boolean(prev.bold) === Boolean(r.bold) &&
      Boolean(prev.italic) === Boolean(r.italic) &&
      (prev.color ?? 'default') === (r.color ?? 'default') &&
      (prev.size ?? 'md') === (r.size ?? 'md')
    ) {
      prev.text += cleanText;
    } else {
      merged.push({
        text: cleanText,
        ...(r.bold ? { bold: true } : {}),
        ...(r.italic ? { italic: true } : {}),
        ...(r.color && r.color !== 'default' ? { color: r.color } : {}),
        ...(r.size && r.size !== 'md' ? { size: r.size } : {})
      });
    }
  }

  return {
    plainText: runsToPlainText(merged),
    runs: merged
  };
}

export const EditableText: React.FC<EditableTextProps> = ({
  value,
  formatted,
  editMode,
  dark = false,
  maxLength,
  singleLine = false,
  allowFormat = true,
  placeholder = 'Nhấn để nhập chữ…',
  className = '',
  ariaLabel,
  onSelectField,
  onCommit,
  children
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const isFocusedRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  const [focused, setFocused] = useState(false);
  const [draftCount, setDraftCount] = useState(() => value.length);

  const alignRef = useRef(formatted?.align);
  alignRef.current = formatted?.align;

  const hasCustomFormat = Boolean(
    formatted &&
      (formatted.align ||
        formatted.runs.some(
          (r) => r.bold || r.italic || (r.color && r.color !== 'default') || (r.size && r.size !== 'md')
        ))
  );

  // Sync DOM from external props (e.g. Undo, Reset, slide change) ONLY when user is not actively typing in this field
  useEffect(() => {
    setDraftCount(value.length);
    if (!editMode || isFocusedRef.current || !editorRef.current) return;
    const runs =
      formatted?.runs && formatted.runs.length > 0 ? formatted.runs : [{ text: value }];
    populateEditorDom(editorRef.current, runs, dark);
  }, [editMode, value, formatted, dark]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const commitNow = useCallback(() => {
    if (!editorRef.current) return;
    const { plainText, runs } = extractRunsFromDom(editorRef.current, maxLength);
    setDraftCount(plainText.length);
    onCommit(plainText, {
      ...(alignRef.current ? { align: alignRef.current } : {}),
      runs
    });
  }, [maxLength, onCommit]);

  const scheduleCommit = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      commitNow();
    }, 800);
  }, [commitNow]);

  if (!editMode) {
    if (children && !hasCustomFormat) {
      return <>{children}</>;
    }
    return <FormattedTextView value={value} formatted={formatted} dark={dark} className={className} />;
  }

  const charWarn = getCharWarningState(draftCount, maxLength);
  const alignClass =
    formatted?.align === 'center' ? 'text-center' : formatted?.align === 'left' ? 'text-left' : '';

  return (
    <div
      className="relative group/edit"
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelectField?.();
      }}
    >
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={ariaLabel || 'Ô chỉnh sửa nội dung'}
        aria-multiline={!singleLine}
        data-placeholder={placeholder}
        onFocus={() => {
          isFocusedRef.current = true;
          setFocused(true);
          onSelectField?.();
        }}
        onBlur={() => {
          isFocusedRef.current = false;
          setFocused(false);
          if (debounceTimerRef.current !== null) {
            window.clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
          }
          commitNow();
        }}
        onKeyDown={(e) => {
          if (singleLine && e.key === 'Enter') {
            e.preventDefault();
            editorRef.current?.blur();
          }
        }}
        onPaste={(e) => {
          e.preventDefault();
          const pasted = sanitizePlainText(e.clipboardData.getData('text/plain'), maxLength);
          const sel = window.getSelection();
          if (!sel || sel.rangeCount === 0) return;
          const range = sel.getRangeAt(0);
          range.deleteContents();
          const node = document.createTextNode(pasted);
          range.insertNode(node);
          range.setStartAfter(node);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          if (editorRef.current) {
            const { plainText } = extractRunsFromDom(editorRef.current, maxLength);
            setDraftCount(plainText.length);
          }
          scheduleCommit();
        }}
        onInput={() => {
          const el = editorRef.current;
          if (!el) return;
          const rawLen = (el.textContent ?? '').length;
          if (rawLen > maxLength) {
            const { plainText, runs } = extractRunsFromDom(el, maxLength);
            populateEditorDom(el, runs, dark);
            setDraftCount(plainText.length);
          } else {
            setDraftCount(rawLen);
          }
          scheduleCommit();
        }}
        className={`cursor-text rounded-xl px-2 py-0.5 outline-2 outline-dashed transition-colors ${
          focused
            ? 'outline-[#B3261E] bg-[#C8963E]/10'
            : 'outline-[#C8963E]/70 hover:outline-[#2F6F6B]'
        } ${alignClass} ${className}`}
      />

      {focused && charWarn.nearLimit && (
        <div
          className={`mt-1 inline-block rounded-lg px-2.5 py-0.5 text-[20px] font-bold ${
            charWarn.atLimit ? 'bg-[#B3261E] text-white' : 'bg-[#C8963E] text-[#1F1A17]'
          }`}
        >
          {charWarn.atLimit
            ? `Đã đạt tối đa ${maxLength} ký tự`
            : `Sắp tràn ô (còn ${charWarn.remaining} ký tự)`}
        </div>
      )}
    </div>
  );
};
