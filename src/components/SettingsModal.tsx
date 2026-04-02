import React, { useState, useEffect } from 'react';
import { X, Loader2, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { apiFetch } from '../lib/utils';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function SettingsModal({ isOpen, onClose, onSave }: SettingsModalProps) {
  const [csvUrl, setCsvUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchSettings();
    }
  }, [isOpen]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/settings');
      if (!response.ok) throw new Error('Failed to fetch settings');
      const data = await response.json();
      setCsvUrl(data.csvUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvUrl }),
      });
      if (!response.ok) throw new Error('Failed to save settings');
      onSave();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Are you sure you want to reset to default settings?')) return;
    setSaving(true);
    try {
      const response = await apiFetch('/api/settings/reset', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to reset settings');
      const data = await response.json();
      setCsvUrl(data.csvUrl);
      onSave();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-2xl font-bold text-black">Settings</h2>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            <div className="p-6 space-y-8 overflow-y-auto max-h-[70vh]">
              {/* How to Install Section */}
              <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100">
                <h3 className="text-[15px] font-bold text-blue-900 mb-3">How to Install</h3>
                <p className="text-[13px] text-blue-700 mb-4">If you don't see the install button:</p>
                <ul className="space-y-2.5">
                  <li className="flex items-start gap-3 text-[13px] text-blue-800">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                    <span>Make sure you opened the app in a <span className="font-bold">New Tab</span> (not inside AI Studio).</span>
                  </li>
                  <li className="flex items-start gap-3 text-[13px] text-blue-800">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                    <span>On iPhone: Tap <span className="font-bold">Share</span> and select <span className="font-bold">"Add to Home Screen"</span>.</span>
                  </li>
                  <li className="flex items-start gap-3 text-[13px] text-blue-800">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                    <span>On Android/Chrome: Look for <span className="font-bold">"Install App"</span> in the browser menu.</span>
                  </li>
                </ul>
              </div>

              {/* CSV URL Section */}
              <div className="space-y-4">
                <label className="block text-[15px] font-bold text-gray-700">
                  CSV Export URL (Google Sheets API)
                </label>
                <div className="relative">
                  <textarea
                    value={csvUrl}
                    onChange={(e) => setCsvUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                    className="w-full h-32 bg-gray-50 border border-gray-200 rounded-2xl p-4 text-[13px] font-mono focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
                    disabled={loading || saving}
                  />
                  {loading && (
                    <div className="absolute inset-0 bg-white/50 flex items-center justify-center rounded-2xl">
                      <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                    </div>
                  )}
                </div>
                <p className="text-[12px] text-gray-400 leading-relaxed">
                  Make sure the Google Sheet is published to the web or accessible via this link. The URL must end with <code className="bg-gray-100 px-1 rounded text-gray-600">export?format=csv</code>.
                </p>
              </div>

              {error && (
                <div className="p-4 bg-red-50 rounded-xl border border-red-100 text-red-600 text-[13px] font-medium">
                  {error}
                </div>
              )}
            </div>

            <div className="p-6 bg-gray-50/50 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <button
                onClick={handleReset}
                disabled={loading || saving}
                className="flex items-center gap-2 text-[14px] font-bold text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                Reset to Default
              </button>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={onClose}
                  className="flex-1 sm:flex-none px-6 py-2.5 text-[14px] font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={loading || saving}
                  className="flex-1 sm:flex-none px-8 py-2.5 bg-blue-600 text-white text-[14px] font-bold rounded-xl shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center min-w-[140px]"
                >
                  {saving ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    'Save & Reload'
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
