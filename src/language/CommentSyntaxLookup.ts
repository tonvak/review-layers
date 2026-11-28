import { parse } from "jsonc-parser";
import * as vscode from "vscode";

import type { CommentSyntax } from "../core/model/threads";
import type { LanguageConfiguration, LanguageContribution } from "../core/model/language";

export class CommentSyntaxLookup {
  private static readonly cache = new Map<string, Promise<CommentSyntax | undefined>>();

  static commentSyntaxFor(languageId: string): Promise<CommentSyntax | undefined> {
    let syntax = CommentSyntaxLookup.cache.get(languageId);
    if (!syntax) {
      syntax = CommentSyntaxLookup.lookup(languageId);
      CommentSyntaxLookup.cache.set(languageId, syntax);
    }
    return syntax;
  }

  private static async lookup(languageId: string): Promise<CommentSyntax | undefined> {
    for (const extension of vscode.extensions.all) {
      const languages = (extension.packageJSON as { contributes?: { languages?: LanguageContribution[] } }).contributes
        ?.languages;
      const language = languages?.find((l) => l.id === languageId && typeof l.configuration === "string");
      if (!language?.configuration) continue;
      const syntax = await CommentSyntaxLookup.readSyntax(vscode.Uri.joinPath(extension.extensionUri, language.configuration));
      if (syntax) return syntax;
    }
    return undefined;
  }

  private static async readSyntax(uri: vscode.Uri): Promise<CommentSyntax | undefined> {
    try {
      const text = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      const { comments } = parse(text) as LanguageConfiguration;
      const line = typeof comments?.lineComment === "string" ? comments.lineComment : comments?.lineComment?.comment;
      if (!line && !comments?.blockComment) return undefined;
      return { line, block: comments?.blockComment };
    } catch {
      return undefined;
    }
  }
}
