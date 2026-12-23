import { type SourceFile, SyntaxKind } from "ts-morph";
import { buildComment, buildTemplateComment } from "./buildComment";

export const suppressTsErrors = ({
  sourceFile,
  commentType,
  withErrorCode,
  message,
}: {
  sourceFile: SourceFile;
  commentType: CommentType;
  withErrorCode: boolean;
  message?: string;
}): {
  text: string;
  count: number;
} => {
  const sourceTextArray = sourceFile.getFullText().split("\n");
  const lineStartOffsets: number[] = [];
  let currentOffset = 0;
  for (const line of sourceTextArray) {
    lineStartOffsets.push(currentOffset);
    currentOffset += line.length + 1;
  }

  const isLineInTemplateText = (lineNumber: number): boolean => {
    const lineStartOffset = lineStartOffsets[lineNumber - 1];
    if (lineStartOffset === undefined) {
      return false;
    }

    return sourceFile.getDescendants().some((node) => {
      const kind = node.getKind();
      let rawStart: number;
      let rawEnd: number;
      if (
        kind === SyntaxKind.TemplateHead ||
        kind === SyntaxKind.TemplateMiddle
      ) {
        rawStart = node.getStart() + 1;
        rawEnd = node.getEnd() - 2;
      } else if (
        kind === SyntaxKind.TemplateTail ||
        kind === SyntaxKind.NoSubstitutionTemplateLiteral
      ) {
        rawStart = node.getStart() + 1;
        rawEnd = node.getEnd() - 1;
      } else {
        return false;
      }

      return lineStartOffset >= rawStart && lineStartOffset <= rawEnd;
    });
  };

  let insertedCommentCount = 0;
  let insertedLineCount = 0;
  const listOfLineNumberWithErrors: number[] = [];

  for (const d of sourceFile.getPreEmitDiagnostics()) {
    const lineNumber = d.getLineNumber();
    const diagnosticCategory = d.getCategory();

    // Skip not error
    if (lineNumber === undefined || diagnosticCategory !== 1) {
      continue;
    }

    // Skip errors in rows with errors already found
    if (listOfLineNumberWithErrors.includes(lineNumber)) {
      continue;
    }

    const targetLineIndex = lineNumber + insertedLineCount - 1;

    if (targetLineIndex > 0 && isLineInTemplateText(lineNumber)) {
      // A new comment line inside a template literal would become part of
      // the runtime string. Append an empty interpolation with the directive
      // to the previous line instead, which suppresses the next-line error
      // without changing the template output.
      sourceTextArray[targetLineIndex - 1] += buildTemplateComment({
        commentType,
        errorCode: d.getCode(),
        withErrorCode,
        message,
      });
    } else {
      // Build comments with indentation matching the error location
      const insertComment = buildComment({
        sourceFile,
        lineNumber,
        commentType: commentType,
        errorCode: d.getCode(),
        withErrorCode: withErrorCode,
        message,
      });

      // Insert comment
      sourceTextArray.splice(targetLineIndex, 0, insertComment);
      insertedLineCount += 1;
    }

    // Increment comment counts
    insertedCommentCount += 1;
    listOfLineNumberWithErrors.push(lineNumber);
  }

  return {
    text: sourceTextArray.join("\n"),
    count: insertedCommentCount,
  };
};
