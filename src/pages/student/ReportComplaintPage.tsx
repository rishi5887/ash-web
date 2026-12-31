import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, Sparkles, ThumbsUp, Upload } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LocationPinPicker } from '../../components/CampusMap';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  CAMPUS_LOCATIONS,
  CATEGORY_OPTIONS,
  getCategoryLabel,
  SEVERITY_OPTIONS,
  VTU_CAMPUS_CENTER,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import {
  createComplaint,
  listComplaintSummaries,
  upvoteComplaintSummary,
} from '../../services/complaintService';
import { detectDuplicates } from '../../services/duplicateDetection';
import { getFriendlyErrorMessage } from '../../services/firebase';
import { calculatePriority } from '../../services/priorityService';
import type {
  AiSuggestion,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintSummary,
  Coordinates,
} from '../../types';
import { compressImageToJpeg, formatBytes } from '../../utils/imageCompressor';

export function ReportComplaintPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qrLocation = searchParams.get('location') ?? '';

  const initialPreset =
    CAMPUS_LOCATIONS.find(
      (p) => p.name.toLowerCase() === qrLocation.trim().toLowerCase()
    ) ?? CAMPUS_LOCATIONS[0];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(qrLocation.trim() || initialPreset.name);
  const [coords, setCoords] = useState<Coordinates>(initialPreset.coords || VTU_CAMPUS_CENTER);
  const [category, setCategory] = useState<ComplaintCategory>('water_leakage');
  const [severity, setSeverity] = useState<ComplaintSeverity>('Medium');

  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageMeta, setImageMeta] = useState('');
  const [compressing, setCompressing] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null);
  const [aiNote, setAiNote] = useState('');

  const [summaries, setSummaries] = useState<ComplaintSummary[]>([]);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [upvoteNotice, setUpvoteNotice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listComplaintSummaries()
      .then(setSummaries)
      .catch(() => undefined);
  }, []);

  const duplicateMatches = useMemo(() => {
    if (title.trim().length < 4 && description.trim().length < 8) return [];
    return detectDuplicates({ title, description, location, category }, summaries, 35);
  }, [title, description, location, category, summaries]);

  const priorityPreview = useMemo(
    () => calculatePriority(severity, duplicateMatches.length),
    [severity, duplicateMatches.length]
  );

  const handlePresetChange = (name: string) => {
    setLocation(name);
    const match = CAMPUS_LOCATIONS.find((c) => c.name === name);
    if (match) setCoords(match.coords);
  };

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setAiNote('');
    setAiSuggestion(null);
    setCompressing(true);

    try {
      const compressed = await compressImageToJpeg(file);
      setImageDataUrl(compressed.dataUrl);
      setImageMeta(`${formatBytes(compressed.sizeBytes)} · ${compressed.width}×${compressed.height} JPEG`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not compress the selected photo.'));
    } finally {
      setCompressing(false);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!imageDataUrl) return;
    setAiLoading(true);
    setAiNote('');
    try {
      const resp = await fetch('/api/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageDataUrl,
          mimeType: 'image/jpeg',
          title,
          description,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiNote(data.error || 'AI analysis is temporarily unavailable. Please choose the category manually.');
        return;
      }
      const suggestion = data as AiSuggestion;
      setAiSuggestion(suggestion);
      if (
        suggestion.predictedCategory !== 'unknown' &&
        CATEGORY_OPTIONS.some((c) => c.value === suggestion.predictedCategory)
      ) {
        setCategory(suggestion.predictedCategory);
      }
    } catch {
      setAiNote('AI analysis could not be reached. You can continue selecting the category manually.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleUpvoteMatch = async (docId: string | undefined, complaintId: string) => {
    if (!docId || !profile) return;
    setError('');
    setUpvoteNotice('');
    try {
      const res = await upvoteComplaintSummary({
        summaryDocId: docId,
        complaintId,
        user: profile,
      });
      setUpvotedIds((prev) => new Set(prev).add(docId));
      setSummaries((prev) =>
        prev.map((s) =>
          s.id === docId
            ? { ...s, upvoteCount: res.newCount, priorityScore: res.newPriorityScore }
            : s
        )
      );
      setUpvoteNotice(`Confirmed ${complaintId}. You do not need to file a duplicate unless your location differs.`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not upvote existing complaint.'));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');

    if (title.trim().length < 5) {
      setError('Title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }
    if (location.trim().length < 2) {
      setError('Please specify the campus location.');
      return;
    }

    setSubmitting(true);
    try {
      const { docId } = await createComplaint({
        student: profile,
        title,
        description,
        location,
        category,
        severity,
        imageDataUrl,
        aiSuggestion,
        duplicateMatches,
        locationCoords: coords,
      });
      navigate(`/student/complaint/${docId}`, { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not submit your complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Report Campus Issue"
      breadcrumb="Student / New Complaint"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {upvoteNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{upvoteNotice}</span>
            </div>
          )}

          {qrLocation && (
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
              Location pre-filled from QR code sticker: <strong>{qrLocation}</strong>
            </div>
          )}

          {/* Details Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">1. Issue details</h2>

            <div>
              <label htmlFor="title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Short title
              </label>
              <input
                id="title"
                type="text"
                required
                minLength={5}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Leaking water tap outside CSE Lab 2"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="description" className="block text-xs font-medium text-slate-700 mb-1.5">
                Description
              </label>
              <textarea
                id="description"
                required
                rows={4}
                minLength={10}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what is damaged, how long it has been happening, and any safety risk."
                className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="category" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="severity" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Severity
                </label>
                <select
                  id="severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as ComplaintSeverity)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  {SEVERITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.hint}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Location Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">2. Location &amp; map pin</h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="preset" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Campus building / zone
                </label>
                <select
                  id="preset"
                  value={CAMPUS_LOCATIONS.some((c) => c.name === location) ? location : ''}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  <option value="">Custom location</option>
                  {CAMPUS_LOCATIONS.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.shortCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="locationText" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Exact spot / landmark
                </label>
                <input
                  id="locationText"
                  type="text"
                  required
                  maxLength={120}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. 2nd Floor Washroom, CSE Block"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <LocationPinPicker coords={coords} onChange={setCoords} />
          </div>

          {/* Photo Evidence & AI Assist */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">3. Photograph &amp; AI category assist</h2>
              <span className="text-xs text-slate-500">Compressed automatically to &le; 300 KB</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
                <Upload className="w-4 h-4" />
                {imageDataUrl ? 'Replace Photo' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageChange(e)}
                  className="sr-only"
                />
              </label>

              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
                <Camera className="w-4 h-4" />
                Use Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleImageChange(e)}
                  className="sr-only"
                />
              </label>

              {imageDataUrl && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAnalyzeImage()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Analyzing…' : 'Suggest Category with AI'}
                </button>
              )}
            </div>

            {compressing && (
              <p className="text-xs text-slate-500">Compressing photograph in browser…</p>
            )}

            {imageDataUrl && (
              <div className="grid sm:grid-cols-2 gap-4 items-start pt-2">
                <img
                  src={imageDataUrl}
                  alt="Compressed complaint preview"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200"
                />
                <div className="space-y-2 text-xs">
                  <p className="text-slate-600 font-mono tabular-nums">{imageMeta}</p>
                  {aiSuggestion && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <p className="font-semibold text-slate-900">
                        Suggested: {getCategoryLabel(aiSuggestion.predictedCategory)}
                        {typeof aiSuggestion.confidence === 'number' && (
                          <span className="font-mono text-slate-500 ml-2">
                            {Math.round(aiSuggestion.confidence * 100)}%
                          </span>
                        )}
                      </p>
                      <p className="text-slate-600">{aiSuggestion.visualDescription}</p>
                      <p className="text-slate-500">{aiSuggestion.reasoning}</p>
                    </div>
                  )}
                  {aiNote && (
                    <p className="text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      {aiNote}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl('');
                      setImageMeta('');
                      setAiSuggestion(null);
                      setAiNote('');
                    }}
                    className="text-xs text-slate-500 hover:text-red-600 underline underline-offset-4 cursor-pointer"
                  >
                    Remove photo
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || compressing}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting report…' : 'Submit Complaint'}
            </button>
          </div>
        </form>

        {/* Right Sidebar: Priority Preview & Duplicate Matches */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Priority score preview</h3>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {priorityPreview.score}
              </span>
              <span className="text-xs font-semibold text-slate-600">
                {priorityPreview.label} priority
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Calculated transparently from severity ({severity}) plus +5 points per matching open report (up to +20).
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Similar open issues</h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {duplicateMatches.length}
              </span>
            </div>

            {duplicateMatches.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                As you type your title and description, CampusEye checks open non-PII summaries to prevent duplicate tickets.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {duplicateMatches.map((m) => (
                  <div key={m.complaintId} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-600">{m.complaintId}</span>
                      <span className="font-mono tabular-nums text-amber-700 font-semibold">
                        {m.similarity}% match
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-900">{m.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {m.location} · {m.status}
                    </p>
                    {m.docId && (
                      <button
                        type="button"
                        disabled={upvotedIds.has(m.docId)}
                        onClick={() => void handleUpvoteMatch(m.docId, m.complaintId)}
                        className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        {upvotedIds.has(m.docId) ? 'Confirmed' : 'Me Too — Upvote instead'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </DashboardLayout>
  );
}
