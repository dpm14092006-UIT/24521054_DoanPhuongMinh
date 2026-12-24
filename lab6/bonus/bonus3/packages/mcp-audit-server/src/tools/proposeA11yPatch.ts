import type { McpServer } from '@modelcontextprotocol/server';
import { createTwoFilesPatch } from 'diff';
import { readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';
import { z } from 'zod';
import { resolveInside, toolError } from '../shared';

// Đổi <div onClick> thành <button type="button" onClick>, sửa từ cuối file lên để vị trí không bị lệch.
export function fixClickableDivs(file: string, text: string): string {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(source) === 'div') {
      const clickable = node.openingElement.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText(source) === 'onClick');
      if (clickable) {
        const open = node.openingElement.tagName;
        const close = node.closingElement.tagName;
        edits.push({ start: open.getStart(source), end: open.end, text: 'button type="button"' });
        edits.push({ start: close.getStart(source), end: close.end, text: 'button' });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return edits.sort((a, b) => b.start - a.start).reduce((t, e) => t.slice(0, e.start) + e.text + t.slice(e.end), text);
}

export function registerPatchTool(server: McpServer) {
  server.registerTool(
    'propose_a11y_patch',
    {
      description: 'MUTATING: tạo unified diff đổi <div onClick> thành <button>. apply=true sẽ GHI file, bắt buộc người dùng duyệt',
      inputSchema: z.object({ file: z.string(), apply: z.boolean().default(false) }),
      outputSchema: z.object({ changed: z.boolean(), applied: z.boolean(), diff: z.string() }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ file, apply }) => {
      try {
        // Khóa thứ hai: server chỉ ghi khi được bật bởi agent có cổng duyệt.
        if (apply && process.env.ALLOW_WRITE !== '1') throw new Error('Ghi file đang bị khóa. Hãy chạy qua qaAgent để người dùng duyệt.');
        if (!/\.(tsx|jsx)$/.test(file)) throw new Error('Chỉ hỗ trợ file .tsx hoặc .jsx');
        const full = resolveInside(file);
        const before = await readFile(full, 'utf8');
        const after = fixClickableDivs(full, before);
        const changed = before !== after;
        const diff = changed ? createTwoFilesPatch(`a/${file}`, `b/${file}`, before, after) : '';
        if (changed && apply) await writeFile(full, after);
        const result = { changed, applied: changed && apply, diff };
        return { content: [{ type: 'text', text: diff || 'Không có gì cần sửa' }], structuredContent: result };
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
