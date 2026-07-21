import React from 'react';
import { Download, Printer, Copy, Share2, X } from 'lucide-react';
import { VisitorRequest } from '../types';

interface ShareDialogProps {
  request: VisitorRequest;
  idx?: number;
  isOpen: boolean;
  onClose: () => void;
  onPrint: () => void;
  onCopy: () => void;
  onDownloadPng: () => void;
  onGeneralShare: () => void;
  isAr: boolean;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  request,
  idx,
  isOpen,
  onClose,
  onPrint,
  onCopy,
  onDownloadPng,
  onGeneralShare,
  isAr
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-[#fef8f4] border border-[#e8e1d3] rounded-[24px] w-full max-w-sm shadow-2xl overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="p-4 border-b border-[#e8e1d3] flex items-center justify-between bg-white/50">
          <h3 className="font-bold text-[#8A1538] flex items-center gap-2">
            <Share2 className="w-4 h-4" />
            {isAr ? 'مشاركة' : 'Share'}
          </h3>
        </div>
        
        <div className="p-4 space-y-3">
          <button
            onClick={() => { onGeneralShare(); onClose(); }}
            className="w-full flex items-center justify-between bg-[#faf5ed] hover:bg-[#f3ead9] border border-[#e8e1d3] text-gray-800 p-4 rounded-xl transition cursor-pointer font-bold text-sm shadow-sm"
          >
            <span>{isAr ? 'مشاركة عامة (واتساب/بريد/...)' : 'General Share (WhatsApp/Email/...)'}</span>
            <span>📱</span>
          </button>
          
          <button
            onClick={() => { onDownloadPng(); onClose(); }}
            className="w-full flex items-center justify-between bg-[#faf5ed] hover:bg-[#f3ead9] border border-[#e8e1d3] text-gray-800 p-4 rounded-xl transition cursor-pointer font-bold text-sm shadow-sm"
          >
            <span>{isAr ? 'حفظ كصورة PNG' : 'Save as PNG image'}</span>
            <span>🖼️</span>
          </button>

          <button
            onClick={() => { onPrint(); onClose(); }}
            className="w-full flex items-center justify-between bg-[#faf5ed] hover:bg-[#f3ead9] border border-[#e8e1d3] text-gray-800 p-4 rounded-xl transition cursor-pointer font-bold text-sm shadow-sm"
          >
            <span>{isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
            <span>📄</span>
          </button>

          <button
            onClick={() => { onCopy(); onClose(); }}
            className="w-full flex items-center justify-between bg-[#faf5ed] hover:bg-[#f3ead9] border border-[#e8e1d3] text-gray-800 p-4 rounded-xl transition cursor-pointer font-bold text-sm shadow-sm"
          >
            <span>{isAr ? 'نسخ التفاصيل' : 'Copy Details'}</span>
            <span>📋</span>
          </button>
        </div>

        <div className="p-4 bg-white/50 border-t border-[#e8e1d3] text-center">
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-800 font-bold text-sm transition cursor-pointer"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
};
