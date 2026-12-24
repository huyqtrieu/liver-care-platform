// Facade of the labs module (ADR-017 §3): medical documents and lab results (M3-BRD D2).

export { type ExtractDeps, extractDocument, failStuckReads, type ScanDeps, scanDocument } from './consumers'
export { LabsModule } from './labs.module'
export { documentUploader } from './uploader'
export { applyAiReadingWithdrawal } from './withdrawal'
