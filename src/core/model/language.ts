export interface LanguageContribution {
  id?: string;
  configuration?: string;
}

export interface LanguageConfiguration {
  comments?: {
    lineComment?: string | { comment?: string };
    blockComment?: [string, string];
  };
}
