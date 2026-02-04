import * as vscode from 'vscode';

type StackItem = {
  char: string;
  position: vscode.Position;
  expectedClose: string;
};

export function activate(context: vscode.ExtensionContext) {
  const collection = vscode.languages.createDiagnosticCollection('plaintext-bracket-linter');
  context.subscriptions.push(collection);

  const updateForDoc = (doc: vscode.TextDocument) => {
    if (doc.languageId !== 'plaintext') {
      return;
    }
    const diagnostics = computeDiagnostics(doc);
    collection.set(doc.uri, diagnostics);
  };

  // Initial run for already-open plaintext docs
  vscode.workspace.textDocuments
    .filter((d: vscode.TextDocument) => d.languageId === 'plaintext')
    .forEach(updateForDoc);

  // Hook events
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(updateForDoc),
    vscode.workspace.onDidChangeTextDocument((e: vscode.TextDocumentChangeEvent) => updateForDoc(e.document)),
    vscode.workspace.onDidSaveTextDocument(updateForDoc),
    vscode.workspace.onDidCloseTextDocument((doc: vscode.TextDocument) => collection.delete(doc.uri))
  );
}

function computeDiagnostics(doc: vscode.TextDocument): vscode.Diagnostic[] {
  const cfg = vscode.workspace.getConfiguration('plaintextBracketLinter');
  const pairStrings = cfg.get<string[]>('pairs', ['()', '[]', '{}', '<>']);
  const severityStr = cfg.get<string>('severity', 'error');
  const severity = toSeverity(severityStr);

  // Build maps for quick lookups
  const openToClose = new Map<string, string>();
  const closeToOpen = new Map<string, string>();
  for (const p of pairStrings) {
    if (typeof p === 'string' && p.length === 2) {
      openToClose.set(p[0], p[1]);
      closeToOpen.set(p[1], p[0]);
    }
  }
  const openers = new Set(openToClose.keys());
  const closers = new Set(closeToOpen.keys());

  const diagnostics: vscode.Diagnostic[] = [];
  const stack: StackItem[] = [];

  for (let line = 0; line < doc.lineCount; line++) {
    const textLine = doc.lineAt(line).text;
    for (let col = 0; col < textLine.length; col++) {
      const ch = textLine[col];

      if (openers.has(ch)) {
        const expectedClose = openToClose.get(ch)!;
        stack.push({
          char: ch,
          position: new vscode.Position(line, col),
          expectedClose
        });
      } else if (closers.has(ch)) {
        if (stack.length === 0) {
          // No opener for this closer
          diagnostics.push(
            makeDiagnostic(
              new vscode.Range(new vscode.Position(line, col), new vscode.Position(line, col + 1)),
              `Unmatched closing '${ch}' with no opening '${closeToOpen.get(ch)}'.`,
              severity
            )
          );
          continue;
        }

        const top = stack[stack.length - 1];
        if (top.expectedClose === ch) {
          // Matched correctly
          stack.pop();
        } else {
          // Mismatch: expected something else
          diagnostics.push(
            makeDiagnostic(
              new vscode.Range(new vscode.Position(line, col), new vscode.Position(line, col + 1)),
              `Mismatched closing '${ch}'. Expected '${top.expectedClose}' for opening '${top.char}' at ${formatPos(
                top.position
              )}.`,
              severity
            )
          );
          // Do not pop; leave the opener to potentially match later or be reported as unclosed.
        }
      }
    }
  }

  // Whatever remains on the stack is unclosed
  for (const item of stack) {
    diagnostics.push(
      makeDiagnostic(
        new vscode.Range(item.position, new vscode.Position(item.position.line, item.position.character + 1)),
        `Unclosed '${item.char}'. Expected '${item.expectedClose}'.`,
        severity
      )
    );
  }

  return diagnostics;
}

function makeDiagnostic(range: vscode.Range, message: string, severity: vscode.DiagnosticSeverity): vscode.Diagnostic {
  const d = new vscode.Diagnostic(range, message, severity);
  d.source = 'Plain Text Bracket Linter';
  return d;
}

function toSeverity(level: string): vscode.DiagnosticSeverity {
  switch (level) {
    case 'warning':
      return vscode.DiagnosticSeverity.Warning;
    case 'information':
      return vscode.DiagnosticSeverity.Information;
    case 'error':
    default:
      return vscode.DiagnosticSeverity.Error;
  }
}

function formatPos(pos: vscode.Position): string {
  // 1-based for readability in messages
  return `line ${pos.line + 1}, col ${pos.character + 1}`;
}

export function deactivate() {
  // nothing to clean up beyond disposables
}