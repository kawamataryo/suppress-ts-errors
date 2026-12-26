import { type SourceFile, ts } from "ts-morph";
import { COMMENT_TYPE } from "./constants";

const getWhiteSpaceCountFromLineNumber = (
  sourceFile: SourceFile,
  lineNumber: number,
): number => {
  const targetLineString = sourceFile.getFullText().split("\n")[lineNumber - 1];
  return targetLineString.search(/\S/);
};

function isSomKindOfJsxAtLine(
  sourceFile: SourceFile,
  lineNumber: number,
): boolean {
  const targetNode = sourceFile.getDescendants().find((node) => {
    return lineNumber === node.getStartLineNumber();
  });
  if (!targetNode) {
    throw new Error(`targetNode is not found at line ${lineNumber}`);
  }

  const isJsxStartOpeningElement =
    targetNode?.getPreviousSibling()?.getKind() ===
      ts.SyntaxKind.OpenParenToken ||
    // This can happen when the error is on the opening JSX tag inside
    // a JSX expression when a block of JSX is being passed as a prop.
    targetNode?.getPreviousSibling()?.getKind() ===
      ts.SyntaxKind.OpenBraceToken;

  const isInnerJsxElement =
    targetNode?.getPreviousSibling()?.getKind() ===
      ts.SyntaxKind.JsxOpeningElement ||
    targetNode?.getPreviousSibling()?.getKind() ===
      ts.SyntaxKind.JsxOpeningFragment;
  const isJsxElement = [
    ts.SyntaxKind.JsxText,
    ts.SyntaxKind.JsxTextAllWhiteSpaces,
    ts.SyntaxKind.JsxElement,
    ts.SyntaxKind.JsxSelfClosingElement,
    ts.SyntaxKind.JsxClosingElement,
    ts.SyntaxKind.JsxFragment,
    ts.SyntaxKind.JsxOpeningFragment,
    ts.SyntaxKind.JsxClosingFragment,
    ts.SyntaxKind.JsxExpression,
    ts.SyntaxKind.JsxOpeningElement,
    // NOTE: Errors in element tags are not jsx comments, so exclude them
    // ts.SyntaxKind.JsxAttribute,
    // ts.SyntaxKind.JsxAttributes,
    // ts.SyntaxKind.JsxSpreadAttribute,
  ].includes(targetNode.getKind());

  return (isJsxElement && !isJsxStartOpeningElement) || isInnerJsxElement;
}

const buildCommentText = ({
  commentType,
  errorCode,
  withErrorCode,
  message,
}: {
  commentType: number;
  errorCode: number;
  withErrorCode: boolean;
  message?: string;
}): string => {
  const comment =
    commentType === 1 ? COMMENT_TYPE.EXPECT_ERROR : COMMENT_TYPE.IGNORE;
  const commentErrorCode = withErrorCode ? ` TS${errorCode}` : "";
  const commentMessage = message ? ` ${message}` : "";
  return `${comment}${commentErrorCode}${commentMessage}`;
};

export const buildTemplateComment = ({
  commentType,
  errorCode,
  withErrorCode,
  message,
}: {
  commentType: number;
  errorCode: number;
  withErrorCode: boolean;
  message?: string;
}): string =>
  `\${"" /* ${buildCommentText({ commentType, errorCode, withErrorCode, message })} */}`;

export const buildComment = ({
  sourceFile,
  lineNumber,
  commentType,
  errorCode,
  withErrorCode,
  message,
}: {
  sourceFile: SourceFile;
  lineNumber: number;
  commentType: number;
  errorCode: number;
  withErrorCode: boolean;
  message?: string;
}): string => {
  const whiteSpaceCount = getWhiteSpaceCountFromLineNumber(
    sourceFile,
    lineNumber,
  );
  const commentText = buildCommentText({
    commentType,
    errorCode,
    withErrorCode,
    message,
  });
  return isSomKindOfJsxAtLine(sourceFile, lineNumber)
    ? `${" ".repeat(whiteSpaceCount)}{/*\n${" ".repeat(
        whiteSpaceCount + 1,
      )}// ${commentText} */}`
    : `${" ".repeat(whiteSpaceCount)}// ${commentText}`;
};
