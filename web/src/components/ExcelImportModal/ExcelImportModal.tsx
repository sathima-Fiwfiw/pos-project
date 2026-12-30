import { useRef, useState, type ReactNode } from 'react';
import type * as XLSX from 'xlsx';
import { CloseIcon, DownloadIcon, UploadIcon } from '../Icons';
import {
  loadExcelWorkbook,
  type ParsedExcelRow,
} from '../../lib/excel';
import './ExcelImportModal.css';

export interface ExcelColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => ReactNode;
}

interface ExcelImportModalProps<T> {
  isOpen: boolean;
  title: string;
  columns: ExcelColumn<T>[];
  pickDefaultSheet: (sheetNames: string[]) => string;
  parseSheet: (workbook: XLSX.WorkBook, sheetName: string) => ParsedExcelRow<T>[];
  onDownloadTemplate: () => void;
  onImport: (validItems: T[]) => Promise<void>;
  onClose: () => void;
  // Refuse the whole file while any row is wrong, instead of skipping it.
  requireAll?: boolean;
  // Shown above the file picker.
  intro?: ReactNode;
}

export function ExcelImportModal<T>({
  isOpen,
  title,
  columns,
  pickDefaultSheet,
  parseSheet,
  onDownloadTemplate,
  onImport,
  onClose,
  requireAll = false,
  intro,
}: ExcelImportModalProps<T>) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [rows, setRows] = useState<ParsedExcelRow<T>[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const validRows = rows.filter((r) => !r.error);
  const invalidCount = rows.length - validRows.length;
  const blocked = validRows.length === 0 || (requireAll && invalidCount > 0);

  const resetAndClose = () => {
    if (submitting) return;
    setFileName(null);
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setRows([]);
    setParseError(null);
    onClose();
  };

  const applySheet = (wb: XLSX.WorkBook, sheet: string) => {
    setSelectedSheet(sheet);
    try {
      const parsed = parseSheet(wb, sheet);
      setRows(parsed);
      if (parsed.length === 0) {
        setParseError('ไม่พบข้อมูลในชีทนี้ ลองเลือกชีทอื่นจากรายการด้านบน');
      } else {
        setParseError(null);
      }
    } catch {
      setRows([]);
      setParseError('อ่านข้อมูลในชีทนี้ไม่สำเร็จ');
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith('.xlsx') &&
      !lower.endsWith('.xls') &&
      !lower.endsWith('.csv')
    ) {
      setParseError('กรุณาเลือกไฟล์ .xlsx, .xls หรือ .csv');
      return;
    }

    setParseError(null);
    setFileName(file.name);
    try {
      const loaded = await loadExcelWorkbook(file);
      if (loaded.sheetNames.length === 0) {
        setWorkbook(null);
        setSheetNames([]);
        setRows([]);
        setParseError('ไม่พบชีทข้อมูลในไฟล์นี้');
        return;
      }
      setWorkbook(loaded.workbook);
      setSheetNames(loaded.sheetNames);
      const bestSheet = pickDefaultSheet(loaded.sheetNames);
      applySheet(loaded.workbook, bestSheet);
    } catch {
      setWorkbook(null);
      setSheetNames([]);
      setRows([]);
      setParseError('อ่านไฟล์ไม่สำเร็จ กรุณาตรวจสอบรูปแบบไฟล์ Excel');
    }
  };

  const handleConfirmImport = async () => {
    if (blocked || submitting) return;
    setSubmitting(true);
    setParseError(null);
    try {
      await onImport(validRows.map((r) => r.data));
      setFileName(null);
      setWorkbook(null);
      setSheetNames([]);
      setSelectedSheet('');
      setRows([]);
      onClose();
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
      onClick={resetAndClose}
    >
      <div
        className="excel-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="excel-modal__header">
          <h2 id="excel-import-title" className="excel-modal__title">
            {title}
          </h2>
          <div className="excel-modal__header-actions">
            <button
              type="button"
              className="btn btn--secondary excel-modal__tpl-btn"
              onClick={onDownloadTemplate}
            >
              <DownloadIcon size={15} />
              <span>ไฟล์ตัวอย่าง (.xlsx)</span>
            </button>
            <button
              type="button"
              className="drawer-panel__close"
              aria-label="ปิดหน้าต่าง"
              onClick={resetAndClose}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </div>

        <div className="excel-modal__body">
          {intro}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            className="sr-only-input"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            className={`excel-dropzone ${
              isDragging ? 'excel-dropzone--dragging' : ''
            } ${workbook ? 'excel-dropzone--compact' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <span className="excel-dropzone__icon">
              <UploadIcon size={20} />
            </span>
            <span className="excel-dropzone__label">
              {fileName ? `${fileName} — คลิกเพื่อเปลี่ยนไฟล์` : 'เลือกไฟล์ Excel (.xlsx / .xls / .csv)'}
            </span>
          </button>

          {workbook && sheetNames.length > 1 && (
            <div className="excel-sheet-bar">
              <label htmlFor="excel-sheet-select" className="excel-sheet-bar__label">
                เลือกชีทข้อมูล
              </label>
              <select
                id="excel-sheet-select"
                className="form-field__input excel-sheet-bar__select"
                value={selectedSheet}
                onChange={(e) => applySheet(workbook, e.target.value)}
              >
                {sheetNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {parseError && (
            <p className="form-card__error" role="alert">
              {parseError}
            </p>
          )}

          {rows.length > 0 && (
            <>
              <div className="excel-summary">
                <span className="excel-summary__ok">
                  พร้อมนำเข้า {validRows.length} รายการ
                </span>
                {invalidCount > 0 && (
                  <span className="excel-summary__err">
                    {requireAll
                      ? `ผิด ${invalidCount} แถว แก้ในไฟล์ก่อนจึงนำเข้าได้`
                      : `ข้าม ${invalidCount} แถวที่ข้อมูลไม่ครบ`}
                  </span>
                )}
              </div>

              <div className="excel-preview-wrap">
                <table className="excel-preview-table">
                  <thead>
                    <tr>
                      <th className="ecol-row">แถว</th>
                      {columns.map((col) => (
                        <th
                          key={col.key}
                          className={
                            col.align === 'right'
                              ? 'ecol-right'
                              : col.align === 'center'
                                ? 'ecol-center'
                                : undefined
                          }
                        >
                          {col.label}
                        </th>
                      ))}
                      <th className="ecol-status">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.rowNumber}
                        className={row.error ? 'excel-row--error' : undefined}
                      >
                        <td className="ecol-row">{row.rowNumber}</td>
                        {columns.map((col) => (
                          <td
                            key={col.key}
                            className={
                              col.align === 'right'
                                ? 'ecol-right'
                                : col.align === 'center'
                                  ? 'ecol-center'
                                  : undefined
                            }
                          >
                            {col.render(row.data)}
                          </td>
                        ))}
                        <td className="ecol-status">
                          {row.error ? (
                            <span className="excel-badge excel-badge--err">
                              {row.error}
                            </span>
                          ) : row.note ? (
                            <span className="excel-badge excel-badge--warn">
                              {row.note}
                            </span>
                          ) : (
                            <span className="excel-badge excel-badge--ok">
                              พร้อมนำเข้า
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="excel-modal__footer">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={submitting}
            onClick={resetAndClose}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="btn btn--success"
            disabled={blocked || submitting}
            onClick={() => void handleConfirmImport()}
          >
            {submitting
              ? 'กำลังนำเข้า...'
              : `นำเข้า ${validRows.length} รายการ`}
          </button>
        </div>
      </div>
    </div>
  );
}
