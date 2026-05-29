import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera, Upload, X, MapPin, Brain, CheckCircle, AlertTriangle,
  ChevronRight, ChevronLeft, Loader2, Sparkles, FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { complaintsAPI, aiAPI } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import CiviMap from '../../components/map/CiviMap';
import { ISSUE_TYPES } from '../../utils/constants';
import { getIssueTypeLabel, getSeverityBgColor } from '../../utils/formatters';

const STEPS = [
  { id: 1, title: 'Upload Photo', icon: Camera },
  { id: 2, title: 'AI Analysis', icon: Brain },
  { id: 3, title: 'Location', icon: MapPin },
  { id: 4, title: 'Submit', icon: CheckCircle },
];

export default function ReportIssue() {
  const [step, setStep] = useState(1);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [description, setDescription] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedComplaint, setSubmittedComplaint] = useState(null);
  const [title, setTitle] = useState('');
  const [issueType, setIssueType] = useState('');
  const [address, setAddress] = useState('');
  const [ward, setWard] = useState('');
  const [selectedPosition, setSelectedPosition] = useState(null);

  const fileInputRef = useRef(null);
  const { position: geoPosition } = useGeolocation();
  const navigate = useNavigate();

  const handleImageUpload = useCallback((e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files.filter(
      (f) => f.type.startsWith('image/') && f.size <= 10 * 1024 * 1024
    );

    if (validFiles.length !== files.length) {
      toast.error('Some files were skipped (only images under 10MB)');
    }

    setImages((prev) => [...prev, ...validFiles].slice(0, 5));

    validFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviews((prev) => [...prev, e.target.result].slice(0, 5));
      };
      reader.readAsDataURL(file);
    });
  }, []);

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const input = { target: { files } };
      handleImageUpload(input);
    }
  }, [handleImageUpload]);

  const handleAnalyze = async () => {
    if (images.length === 0 && !description) {
      toast.error('Please upload a photo or enter a description');
      return;
    }

    setAnalyzing(true);
    setStep(2);

    try {
      const formData = new FormData();
      if (images.length > 0) formData.append('images', images[0]);
      formData.append('description', description || '');

      const { data } = await aiAPI.analyzeImage(formData);
      const analysis = data?.analysis;

      if (analysis && !analysis.error && analysis.confidence > 0.2) {
        setAiResult(analysis);
        setTitle(analysis.aiTitle || description?.substring(0, 50) || 'Civic issue');
        // Only override issueType if AI has a valid category
        if (analysis.category && analysis.category !== 'other') {
          setIssueType(analysis.category);
        }
        toast.success('AI analysis complete!');
      } else {
        // AI failed or low confidence — keep user's current selection
        const currentType = issueType || 'other';
        const fallback = {
          category: currentType,
          severity: 5,
          severityReason: 'Classify manually below',
          estimatedAge: 'Unknown',
          confidence: 0.25,
          suggestedDepartment: 'General',
          urgencyLevel: 'medium',
          aiTitle: description?.substring(0, 50) || 'Civic issue',
        };
        setAiResult(fallback);
        setTitle(description?.substring(0, 50) || 'Civic issue');
        // Don't override — keep user's current issueType selection
      }
    } catch (err) {
      console.warn('AI analysis failed, using fallback:', err.message);
      const currentType = issueType || 'other';
      const fallback = {
        category: currentType,
        severity: 5,
        severityReason: 'AI unavailable — classify manually',
        estimatedAge: 'Unknown',
        confidence: 0.25,
        suggestedDepartment: 'General',
        urgencyLevel: 'medium',
        aiTitle: description?.substring(0, 50) || 'Civic issue',
      };
      setAiResult(fallback);
      setTitle(description?.substring(0, 50) || 'Civic issue');
      // Don't override — keep user's current issueType selection
    } finally {
      setAnalyzing(false);
    }
  };

  const handleLocationSelect = (latlng) => {
    setSelectedPosition({ lat: latlng.lat, lng: latlng.lng });
  };

  const handleSubmit = async () => {
    if (!title) { toast.error('Title is required'); return; }
    if (!description) { toast.error('Description is required'); return; }

    setSubmitting(true);
    try {
      const formData = new FormData();
      images.forEach((img) => formData.append('images', img));
      formData.append('title', title);
      formData.append('description', description);
      formData.append('issueType', issueType || 'other');
      formData.append('address', address);
      formData.append('ward', ward);
      formData.append('city', 'Bhopal');

      const pos = selectedPosition || geoPosition;
      if (pos) {
        formData.append('lat', pos.lat);
        formData.append('lng', pos.lng);
      }

      const { data } = await complaintsAPI.create(formData);
      setSubmittedComplaint(data.complaint);
      setSubmitted(true);
      setStep(4);
      toast.success('Complaint submitted successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit complaint');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted && submittedComplaint) {
    return (
      <div className="page-container flex items-center justify-center min-h-[70vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center max-w-md"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', damping: 10, delay: 0.2 }}
            className="w-20 h-20 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <motion.path
                d="M10 20L17 27L30 13"
                stroke="#27A85E"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, delay: 0.5 }}
              />
            </svg>
          </motion.div>

          <h2 className="text-2xl font-display font-bold text-gray-900 mb-2">
            Complaint Registered!
          </h2>
          <p className="text-gray-500 mb-4">Your issue has been reported and will be addressed.</p>

          <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 mb-6">
            <p className="text-sm text-gray-500 mb-1">Complaint ID</p>
            <p className="text-xl font-mono font-bold text-primary-700">
              {submittedComplaint.complaintId}
            </p>
          </div>

          <div className="flex gap-3 justify-center">
            <Button
              variant="primary"
              onClick={() => navigate(`/complaint/${submittedComplaint._id}`)}
            >
              Track Complaint
            </Button>
            <Button variant="outline" onClick={() => navigate('/my-complaints')}>
              My Complaints
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="page-container max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-gray-900 mb-1">Report a Civic Issue</h1>
        <p className="text-gray-500 mb-8">Help improve your city by reporting problems in your area.</p>
      </motion.div>

      {/* Step Progress */}
      <div className="flex items-center gap-2 mb-8">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center flex-1">
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              step >= s.id
                ? 'bg-primary-700 text-white'
                : 'bg-gray-100 text-gray-400'
            }`}>
              <s.icon size={16} />
              <span className="hidden sm:inline">{s.title}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 ${step > s.id ? 'bg-primary-500' : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* Step 1: Photo Upload */}
        {step === 1 && (
          <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <Card hover={false} className="mb-6">
              <h3 className="text-lg font-display font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Camera size={20} className="text-accent-600" />
                Upload Photo
              </h3>

              <div
                className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-primary-400 hover:bg-primary-50/50 transition-all"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  className="hidden"
                  onChange={handleImageUpload}
                />
                <Upload size={32} className="text-gray-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-gray-700 mb-1">
                  Drag & drop photos or click to upload
                </p>
                <p className="text-xs text-gray-400">
                  JPEG, PNG, WebP up to 10MB • Max 5 photos
                </p>
              </div>

              {previews.length > 0 && (
                <div className="flex gap-3 mt-4 flex-wrap">
                  {previews.map((preview, i) => (
                    <div key={i} className="relative w-24 h-24 rounded-lg overflow-hidden border border-surface-border">
                      <img src={preview} alt={`Upload ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center"
                      >
                        <X size={12} className="text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card hover={false} className="mb-6">
              <h3 className="text-lg font-display font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FileText size={20} className="text-primary-600" />
                Describe the Issue
              </h3>
              <textarea
                className="textarea-field h-28"
                placeholder="Describe the problem in detail. What is the issue? How does it affect your area?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Card>

            <div className="flex justify-end">
              <Button onClick={handleAnalyze} icon={Sparkles} disabled={images.length === 0 && !description}>
                Analyze with AI
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 2: AI Analysis */}
        {step === 2 && (
          <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <Card hover={false} className="mb-6">
              <h3 className="text-lg font-display font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <Brain size={20} className="text-primary-600" />
                AI Analysis Result
              </h3>

              {analyzing ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    className="w-12 h-12 border-3 border-gray-200 border-t-primary-600 rounded-full mb-4"
                    style={{ borderWidth: 3 }}
                  />
                  <motion.p
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="text-sm text-gray-500"
                  >
                    AI is analyzing your image...
                  </motion.p>
                </div>
              ) : aiResult ? (
                <div className="space-y-6">
                  {/* Category */}
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Detected Category</p>
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="inline-flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-lg px-4 py-2"
                    >
                      <span className="text-lg">{ISSUE_TYPES.find(t => t.value === aiResult.category)?.icon || '📋'}</span>
                      <span className="font-semibold text-primary-700">{getIssueTypeLabel(aiResult.category)}</span>
                    </motion.div>
                  </div>

                  {/* Severity */}
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Severity Level</p>
                    <div className="flex items-center gap-4">
                      <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: getSeverityBgColor(aiResult.severity) }}
                          initial={{ width: 0 }}
                          animate={{ width: `${aiResult.severity * 10}%` }}
                          transition={{ duration: 0.8 }}
                        />
                      </div>
                      <span className="text-2xl font-bold font-mono" style={{ color: getSeverityBgColor(aiResult.severity) }}>
                        {aiResult.severity}/10
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{aiResult.severityReason}</p>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-500 mb-1">Confidence</p>
                      <p className="text-lg font-bold text-gray-900">{(aiResult.confidence * 100).toFixed(0)}%</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-500 mb-1">Urgency</p>
                      <p className="text-lg font-bold text-gray-900 capitalize">{aiResult.urgencyLevel}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-500 mb-1">Estimated Age</p>
                      <p className="text-sm font-medium text-gray-900">{aiResult.estimatedAge}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-500 mb-1">Department</p>
                      <p className="text-sm font-medium text-gray-900">{aiResult.suggestedDepartment}</p>
                    </div>
                  </div>

                  {/* Override */}
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Override Category (if AI got it wrong)</p>
                    <div className="flex flex-wrap gap-2">
                      {ISSUE_TYPES.map((type) => (
                        <button
                          key={type.value}
                          onClick={() => setIssueType(type.value)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                            issueType === type.value
                              ? 'bg-primary-700 text-white border-primary-700'
                              : 'bg-white text-gray-600 border-gray-300 hover:border-primary-400'
                          }`}
                        >
                          {type.icon} {type.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </Card>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)} icon={ChevronLeft}>Back</Button>
              <Button onClick={() => { if (!selectedPosition && geoPosition) setSelectedPosition(geoPosition); setStep(3); }} icon={ChevronRight} disabled={analyzing}>
                Set Location
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Location */}
        {step === 3 && (
          <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <Card hover={false} className="mb-6">
              <h3 className="text-lg font-display font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MapPin size={20} className="text-accent-600" />
                Pin the Location
              </h3>
              <p className="text-sm text-gray-500 mb-4">Click on the map to set the exact location of the issue, or we&apos;ll use your GPS.</p>

              <CiviMap
                center={selectedPosition ? [selectedPosition.lat, selectedPosition.lng] : geoPosition ? [geoPosition.lat, geoPosition.lng] : undefined}
                zoom={15}
                onLocationSelect={handleLocationSelect}
                selectedPosition={selectedPosition}
                height="350px"
              />

              {selectedPosition && (
                <p className="text-xs text-gray-500 mt-2 font-mono">
                  📍 {selectedPosition.lat.toFixed(5)}, {selectedPosition.lng.toFixed(5)}
                </p>
              )}
            </Card>

            <Card hover={false} className="mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Address" placeholder="Street, landmark, area" value={address} onChange={(e) => setAddress(e.target.value)} />
                <Input label="Ward" placeholder="e.g. Ward 1" value={ward} onChange={(e) => setWard(e.target.value)} />
              </div>
            </Card>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)} icon={ChevronLeft}>Back</Button>
              <Button onClick={() => setStep(4)} icon={ChevronRight}>Review & Submit</Button>
            </div>
          </motion.div>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && !submitted && (
          <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <Card hover={false} className="mb-6">
              <h3 className="text-lg font-display font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <CheckCircle size={20} className="text-success-600" />
                Review & Submit
              </h3>

              {previews.length > 0 && (
                <div className="flex gap-3 mb-6 overflow-x-auto pb-2">
                  {previews.map((p, i) => (
                    <img key={i} src={p} alt={`Preview ${i}`} className="w-28 h-20 rounded-lg object-cover flex-shrink-0 border border-surface-border" />
                  ))}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    className="input-field"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Short descriptive title"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    className="textarea-field h-24"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              {aiResult && (
                <div className="mt-6 flex flex-wrap gap-3">
                  <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm">
                    <span className="text-gray-500">Type:</span>{' '}
                    <span className="font-medium">{getIssueTypeLabel(issueType)}</span>
                  </div>
                  <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm">
                    <span className="text-gray-500">Severity:</span>{' '}
                    <span className="font-bold" style={{ color: getSeverityBgColor(aiResult.severity) }}>{aiResult.severity}/10</span>
                  </div>
                  {address && (
                    <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm">
                      <span className="text-gray-500">Location:</span>{' '}
                      <span className="font-medium">{address}</span>
                    </div>
                  )}
                </div>
              )}

              {!images.length && (
                <div className="mt-4 flex items-center gap-2 bg-warning-50 border border-warning-100 rounded-lg p-3 text-sm text-warning-600">
                  <AlertTriangle size={16} />
                  No photo attached — adding a photo improves AI accuracy and resolution speed.
                </div>
              )}
            </Card>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(3)} icon={ChevronLeft}>Back</Button>
              <Button onClick={handleSubmit} loading={submitting} icon={CheckCircle} variant="accent">
                Submit Complaint
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
