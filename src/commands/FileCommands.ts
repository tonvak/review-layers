import * as vscode from 'vscode';

import type { CommandContext } from './context';

import { REVIEW_INSTRUCTIONS, AGENT_PROMPT } from '../core/model/prompts';
export class FileCommands {
  static async copyAgentPrompt(): Promise<void> {
    await vscode.env.clipboard.writeText(AGENT_PROMPT);
    void vscode.window.showInformationMessage('Layers: prompt copied. Paste it into your coding agent to generate .layers.json.');
  }

  static async copyReviewInstructions(): Promise<void> {
    await vscode.env.clipboard.writeText(REVIEW_INSTRUCTIONS);
    void vscode.window.showInformationMessage(
      "Layers: review-thread instructions copied. Paste them into your project's AGENTS.md.",
    );
  }

  static async openLayersFile({ store }: CommandContext): Promise<void> {
    if (!store.whyFileIsInvalid) store.updateUnlessFileIsInvalid((layers) => layers);
    await vscode.window.showTextDocument(store.uri);
  }
}
