import React, { useState, useEffect } from 'react';
import { analyzeText, fetchFreeModels, DEFAULT_MODEL, FreeModel } from './services/openrouterService';
import { AnalysisResult, HistoryItem } from './types';
import { EquationViewer } from './components/EquationViewer';
import { ThemeChart } from './components/ThemeChart';
import { DecompositionView } from './components/DecompositionView';
import { DeductionCard } from './components/DeductionCard';
import { ReligiousArticle } from './components/ReligiousArticle';
import { VerseSelector } from './components/VerseSelector';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sparkles, Search, BookOpen, Loader2, History, RotateCcw, Cpu, ChevronDown, Check } from 'lucide-react';

const DEFAULT_TEXT = "إِنَّ اللَّهَ مَعَ الصَّابِرِينَ";

const App: React.FC = () => {
  const [inputText, setInputText] = useState(DEFAULT_TEXT);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [models, setModels] = useState<FreeModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try {
      return localStorage.getItem('quran_selected_model') || DEFAULT_MODEL;
    } catch {
      return DEFAULT_MODEL;
    }
  });
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [isLoadingModels, setIsLoadingModels] = useState(true);

  // Load history + free models list on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('quran_analysis_history');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHistory(parsed.filter(
            (h): h is HistoryItem =>
              !!h && typeof h === 'object' && !!(h as HistoryItem).result
          ));
        }
      }
    } catch (e) {
      console.error("Failed to parse history", e);
    }

    fetchFreeModels().then((list) => {
      setModels(list);
      setIsLoadingModels(false);
    }).catch(() => setIsLoadingModels(false));
  }, []);

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    try {
      localStorage.setItem('quran_selected_model', modelId);
    } catch (e) {
      console.warn('Failed to save selected model', e);
    }
    setShowModelMenu(false);
  };

  const selectedModelName =
    models.find((m) => m.id === selectedModel)?.name ?? selectedModel;

  const addToHistory = (res: AnalysisResult) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      result: res
    };
    // Keep last 10 items
    const updated = [newItem, ...history].slice(0, 10);
    setHistory(updated);
    try {
      localStorage.setItem('quran_analysis_history', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save history', e);
    }
  };

  const handleAnalyze = async () => {
    if (!inputText.trim()) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const analysis = await analyzeText(inputText, selectedModel);
      setResult(analysis);
      addToHistory(analysis);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "حدث خطأ أثناء تحليل النص. يرجى التأكد من الاتصال والمحاولة مرة أخرى."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const restoreFromHistory = (item: HistoryItem) => {
    if (!item?.result || typeof item.result !== 'object') return;
    setResult(item.result);
    setInputText(String(item.result.originalText ?? ''));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary
      onReset={() => window.location.reload()}
      resetLabel="إعادة تحميل الصفحة"
    >
    <div className="min-h-screen font-sans text-slate-800 pb-20">
      {/* Header */}
      <header className="bg-emerald-950 text-white shadow-lg relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
           <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                  <pattern id="islamic-pattern" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M0 20 L20 0 L40 20 L20 40 Z" fill="none" stroke="white" strokeWidth="1"/>
                  </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#islamic-pattern)"/>
           </svg>
        </div>
        <div className="container mx-auto px-4 py-8 relative z-10 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gold-500 p-2 rounded-lg text-emerald-950">
               <BookOpen size={32} />
            </div>
            <div>
              <h1 className="text-3xl font-bold font-serif tracking-wide">التأصيل الفقهي والبنيوي للقرآن الكريم</h1>
              <p className="text-emerald-200 text-sm font-light tracking-widest uppercase opacity-80">
                Structural & Fiqh Rooting of the Holy Quran
              </p>
            </div>
          </div>
          <div className="text-center md:text-left">
            <span className="inline-block bg-emerald-900/50 px-4 py-1 rounded-full text-xs text-emerald-100 border border-emerald-800">
              V 1.0 Beta &bull; Powered by OpenRouter
            </span>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 -mt-6 relative z-20">
        {/* Input Section */}
        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 max-w-4xl mx-auto border-t-4 border-gold-500">
          
          <VerseSelector 
            isLoading={isLoading} 
            onTextLoaded={(text) => setInputText(text)} 
          />

          <label className="block text-slate-600 mb-2 font-medium">النص القرآني للتحليل</label>
          <div className="relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl p-4 text-xl md:text-2xl font-serif text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all min-h-[120px] resize-y placeholder:text-slate-300"
              placeholder="اكتب الآية أو استخدم أداة الجلب أعلاه..."
              dir="rtl"
            />
            
            <div className="flex flex-col md:flex-row items-center justify-end mt-4 gap-4">
              
              {/* Free Model Selector Button */}
              <div className="relative w-full md:w-auto">
                <button
                  onClick={() => setShowModelMenu((v) => !v)}
                  disabled={isLoading}
                  className="w-full md:w-auto bg-white border-2 border-emerald-700 text-emerald-800 px-5 py-3 rounded-lg flex items-center justify-center gap-2 font-bold transition-colors hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-md text-sm"
                >
                  <Cpu className="w-4 h-4" />
                  <span className="max-w-[220px] truncate">
                    {isLoadingModels ? 'جاري جلب اللائحة...' : selectedModelName}
                  </span>
                  <ChevronDown className="w-4 h-4" />
                </button>

                {showModelMenu && (
                  <>
                    {/* Backdrop */}
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowModelMenu(false)}
                    />
                    {/* Dropdown */}
                    <div className="absolute bottom-full mb-2 right-0 z-50 w-80 max-h-80 overflow-y-auto bg-white border-2 border-emerald-700 rounded-xl shadow-2xl py-2">
                      <div className="px-3 py-2 text-xs text-slate-400 border-b border-slate-100 flex items-center justify-between">
                        <span>النماذج المجانية على OpenRouter</span>
                        <span>{models.length} نموذج</span>
                      </div>
                      {isLoadingModels ? (
                        <div className="p-4 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                          <Loader2 className="animate-spin w-4 h-4" />
                          جاري جلب اللائحة...
                        </div>
                      ) : (
                        models.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => handleSelectModel(m.id)}
                            className={`w-full text-right px-3 py-2.5 flex items-center justify-between gap-2 text-sm transition-colors ${
                              selectedModel === m.id
                                ? 'bg-emerald-50 text-emerald-800 font-bold'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate">{m.name}</span>
                            {selectedModel === m.id && (
                              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Action Button */}
              <div className="w-full md:w-auto">
                 <button
                  onClick={handleAnalyze}
                  disabled={isLoading || !inputText.trim()}
                  className="w-full md:w-auto bg-emerald-800 hover:bg-emerald-900 text-white px-8 py-3 rounded-lg flex items-center justify-center gap-2 font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md text-lg"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="animate-spin w-5 h-5" />
                      جاري المعالجة...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 text-gold-400" />
                      تحليل رياضي
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">
              {error}
            </div>
          )}
        </div>

        {/* Results Section - Conditionally Rendered */}
        {result && !isLoading && (
          <ErrorBoundary
            resetKey={result}
            onReset={() => setResult(null)}
            resetLabel="إخفاء النتائج"
          >
          <div className="mt-12 max-w-6xl mx-auto animate-fade-in-up space-y-8">
            
            {/* 1. The Equation */}
            <EquationViewer equation={result.equation} />

            {/* 2. Grid Layout for Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Chart */}
              <div className="md:col-span-1">
                <ThemeChart data={result.themes} />
              </div>

              {/* Decomposition */}
              <div className="md:col-span-1">
                <DecompositionView items={result.decomposition} />
              </div>
            </div>

            {/* 3. Deduction */}
            <DeductionCard text={result.deduction} dominant={result.dominantTheme} />

            {/* 4. Religious Article (Fiqh Style) */}
            <ReligiousArticle article={result.religiousArticle} />

          </div>
          </ErrorBoundary>
        )}

        {/* Empty State / Placeholder */}
        {!result && !isLoading && (
          <div className="mt-20 text-center opacity-40">
            <Search className="w-16 h-16 mx-auto mb-4 text-slate-300" />
            <h2 className="text-xl font-bold text-slate-400">بانتظار المدخلات...</h2>
            <p className="text-slate-400">ابدأ بإدخال آية لتحويلها إلى معادلات واستنتاجات.</p>
          </div>
        )}

        {/* History Section */}
        {history.length > 0 && !isLoading && (
          <div className="mt-16 max-w-4xl mx-auto">
            <div className="flex items-center gap-2 mb-4 text-slate-600 border-b pb-2">
              <History className="w-5 h-5" />
              <h3 className="font-bold text-lg">سجل التحليلات السابقة</h3>
            </div>
            <div className="grid gap-3">
              {history.map((item) => (
                <div 
                  key={item.id} 
                  className="bg-white p-4 rounded-xl border border-slate-200 hover:shadow-md transition-shadow flex justify-between items-center group cursor-pointer"
                  onClick={() => restoreFromHistory(item)}
                >
                  <div className="flex-1 truncate ml-4">
                     <p className="font-serif text-lg text-slate-800 truncate">{String(item.result?.originalText ?? '')}</p>
                     <p className="text-xs text-slate-500 mt-1">
                       المتغير المهيمن: <span className="text-emerald-600 font-medium">{String(item.result?.dominantTheme ?? '')}</span>
                     </p>
                  </div>
                  <div className="flex items-center gap-3">
                     <span className="text-xs text-slate-400 font-mono">
                        {new Date(item.timestamp).toLocaleDateString('ar-EG')}
                     </span>
                     <button className="p-2 rounded-full bg-slate-50 text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                       <RotateCcw className="w-4 h-4" />
                     </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="mt-20 py-8 text-center text-slate-400 text-sm border-t border-slate-200 bg-slate-50">
        <p className="mb-2">تم بناء هذا النظام وفق منهجية &quot;القرآنوميكا&quot; للمحاكاة الرياضية.</p>
        <p className="font-medium text-slate-500">
          حقوق المطور للدكتور سعودي محمد سطيف الجزائر فبراير 2026
        </p>
      </footer>
    </div>
    </ErrorBoundary>
  );
};

export default App;