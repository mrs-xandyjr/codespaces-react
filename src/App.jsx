import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp } from "firebase/app";
import { getFirestore, doc, collection, query, orderBy, onSnapshot, setDoc, deleteDoc } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import {
  Calendar, Clock, MapPin, Plus, Trash2, Edit3, Share2, Download, Upload,
  Sun, Moon, Search, Filter, CheckSquare, Square, X, AlertTriangle, Maximize2, Minimize2, RotateCcw,
  Eye, Copy, RefreshCw, Tag, Info, Check, ShieldAlert, Zap, Layers, Sparkles, Palette,
  ChevronDown, ChevronLeft, ChevronRight, Sliders, Undo2, Redo2, Printer, GripVertical, Columns, Code, ExternalLink, BookOpen, Users, List, Bookmark, History, GitBranch
} from 'lucide-react';

// Firebase credentials for Cloud Synchronization
const firebaseConfig = {
  apiKey: "AIzaSyBY6uRgGySpqdtoZqhktEwOBv1XSrUC8oE",
  authDomain: "ymsat2027-sched.firebaseapp.com",
  projectId: "ymsat2027-sched",
  storageBucket: "ymsat2027-sched.firebasestorage.app",
  messagingSenderId: "41402422776",
  appId: "1:41402422776:web:026634e7a70a6453d0b20d",
  measurementId: "G-3NXNS2DVLS"
};

// Initialize Firebase App, Firestore, and Authentication single instances
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const FIREBASE_DOC_PATH = "ymsat2027";
const MAX_SAVE_POINTS = 20;

// Schedule dates from January 20 to January 27, 2027 (8 Days)
const EVENT_DATES = [
  { id: '2027-01-20', label: 'Jan 20, 2027', dayName: 'Wednesday' },
  { id: '2027-01-21', label: 'Jan 21, 2027', dayName: 'Thursday' },
  { id: '2027-01-22', label: 'Jan 22, 2027', dayName: 'Friday' },
  { id: '2027-01-23', label: 'Jan 23, 2027', dayName: 'Saturday' },
  { id: '2027-01-24', label: 'Jan 24, 2027', dayName: 'Sunday' },
  { id: '2027-01-25', label: 'Jan 25, 2027', dayName: 'Monday' },
  { id: '2027-01-26', label: 'Jan 26, 2027', dayName: 'Tuesday' },
  { id: '2027-01-27', label: 'Jan 27, 2027', dayName: 'Wednesday' },
];

// Default STEM Unit Categories Order
const DEFAULT_STEM_UNITS = ['CHEM', 'BIO', 'PHYS', 'MATH', 'IES', 'TECH', 'RES', 'CS'];

// Fixed Primary Grade Tags
const FIXED_GRADE_TAGS = [
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12'
];

// SYP Specialized Subject Tags
const SYP_TAGS = [
  'SYP (Bio)',
  'SYP (Chem)',
  'SYP (Phys)'
];

const TAG_ORDER_PRIORITY = [
  ...FIXED_GRADE_TAGS,
  ...SYP_TAGS,
  'Guests (Students)',
  'Guests (Teachers)'
];

// Preset Pastel Tags including Grade 7-12, SYP, and Guest categories
const DEFAULT_TAGS = [
  { id: 'tag-g7', name: 'Grade 7', color: '#a7f3d0' },  // pastel green
  { id: 'tag-g8', name: 'Grade 8', color: '#fef08a' },  // pastel yellow
  { id: 'tag-g9', name: 'Grade 9', color: '#fca5a5' },  // pastel red
  { id: 'tag-g10', name: 'Grade 10', color: '#93c5fd' }, // pastel blue
  { id: 'tag-g11', name: 'Grade 11', color: '#fbcfe8' }, // pastel pink
  { id: 'tag-g12', name: 'Grade 12', color: '#fed7aa' }, // pastel orange
  { id: 'tag-syp-bio', name: 'SYP (Bio)', color: '#bbf7d0' }, // pastel mint
  { id: 'tag-syp-chem', name: 'SYP (Chem)', color: '#fde68a' }, // pastel warm yellow
  { id: 'tag-syp-phys', name: 'SYP (Phys)', color: '#e9d5ff' }, // pastel lavender
  { id: 'tag-gs', name: 'Guests (Students)', color: '#ddd6fe' }, // pastel purple
  { id: 'tag-gt', name: 'Guests (Teachers)', color: '#bae6fd' }, // pastel cyan
];

// 30 Total Color Presets
const PASTEL_PALETTE = [
  '#a7f3d0', '#fef08a', '#fca5a5', '#93c5fd', '#fbcfe8', '#fed7aa',
  '#c084fc', '#ddd6fe', '#bae6fd', '#bbf7d0', '#fde68a', '#e2e8f0',
  '#cbd5e1', '#f472b6', '#fb7185', '#e879f9', '#a855f7', '#818cf8',
  '#60a5fa', '#38bdf8', '#2dd4bf', '#34d399', '#a3e635', '#facc15',
  '#fbbf24', '#fb923c', '#f87171', '#94a3b8', '#d9f99d', '#e9d5ff'
];

// Initial default Opening Program activity covering all grades
const DEFAULT_INITIAL_ACTIVITIES = [
  {
    id: 'act-opening-program',
    title: 'Opening Program',
    date: '2027-01-20',
    startTime: '07:30',
    endTime: '08:30',
    venue: 'Gymnasium / Main Stage',
    description: 'YMSAT 2027 Grand Opening Ceremony and Keynote Addresses',
    tags: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    stemUnits: [],
    pax: ''
  }
];

const DEFAULT_SAVED_VENUES = ['Gymnasium / Main Stage'];

// Extract sandbox ID from URL hash (e.g., #sandbox=abc123)
function extractSandboxIdFromHash() {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/sandbox=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

// Parse comma-separated venue string into clean array of individual venues
function parseVenues(venueStr) {
  if (!venueStr || typeof venueStr !== 'string') return [];
  return venueStr
    .split(',')
    .map(v => v.trim())
    .filter(v => v.length > 0);
}

// Convert "HH:MM" string to minutes from midnight
function timeToMins(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

// Convert minutes from midnight back to "HH:MM" string
function minsToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Format "HH:MM" 24h string into 12h AM/PM display string
function format12H(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

// Format ISO timestamp nicely for Save Points & Sandboxes
function formatSaveTimestamp(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return isoStr;
  }
}

// Snap a minute value to nearest 5-minute increment
function snapTo5Mins(mins) {
  return Math.round(mins / 5) * 5;
}

// Adaptive title font sizing prioritizing title visibility even in very short duration blocks
function getAdaptiveTitleSizeClass(title, isFullDay = false, widthPercent = 100, renderedHeightPx = 100) {
  const len = (title || '').trim().length;
  const isExtraNarrow = widthPercent <= 14; // e.g., SYP sub-lanes or 8+ simultaneous lanes
  const isNarrow = widthPercent <= 25;      // e.g., single grade lane out of 6+
  const isUltraShort = renderedHeightPx < 22;
  const isShort = renderedHeightPx < 36;

  if (isUltraShort) {
    if (len > 36 || isExtraNarrow) return 'text-[7px] leading-[1.05]';
    if (len > 20 || isNarrow) return 'text-[7.5px] leading-[1.05]';
    return 'text-[8px] leading-[1.08]';
  }

  if (isShort) {
    if ((isExtraNarrow && len > 16) || len > 45 || (isNarrow && len > 30)) {
      return 'text-[7.5px] leading-[1.08]';
    }
    if ((isExtraNarrow && len > 8) || len > 26 || isNarrow) {
      return 'text-[8px] leading-[1.1]';
    }
    return 'text-[9px] leading-[1.12]';
  }

  if (isFullDay) {
    if (isExtraNarrow && len > 24) return 'text-[8.5px] sm:text-[9px] leading-tight';
    if (len > 65 || (isNarrow && len > 42)) return 'text-[9px] sm:text-[10px] leading-tight';
    if (len > 48) return 'text-[10px] sm:text-[11px] leading-tight';
    if (len > 32) return 'text-[11px] sm:text-xs leading-tight';
    return 'text-xs sm:text-sm leading-snug';
  }

  if ((isExtraNarrow && len > 18) || len > 56 || (isNarrow && len > 42)) {
    return 'text-[8px] leading-[1.12]';
  }
  if ((isExtraNarrow && len > 10) || len > 42 || (isNarrow && len > 28)) {
    return 'text-[8.5px] leading-[1.15]';
  }
  if (len > 30 || isNarrow) {
    return 'text-[9px] leading-tight';
  }
  if (len > 18) {
    return 'text-[10px] leading-tight';
  }
  return 'text-[11px] leading-tight';
}

/**
 * Helper for Mobile View: determines an activity's primary desktop lane rank
 * (Grade 7 = 0, Grade 8 = 1, ..., SYP, Guests, then custom/untagged)
 */
function getActivityLaneRank(act) {
  if (!act.tags || act.tags.length === 0) return { priority: 9999, customLabel: '\uffff' };

  let bestPriority = 9999;
  let bestCustomLabel = '\uffff';

  act.tags.forEach(tag => {
    const idx = TAG_ORDER_PRIORITY.indexOf(tag);
    if (idx !== -1) {
      if (idx < bestPriority) bestPriority = idx;
    } else if (bestPriority === 9999 && tag.localeCompare(bestCustomLabel) < 0) {
      bestCustomLabel = tag;
    }
  });

  return { priority: bestPriority, customLabel: bestCustomLabel };
}

/**
 * Detects Tag Conflicts (shared tags on time overlap) and Multi-Venue Conflicts (any shared venue on time overlap)
 */
function detectConflicts(activities) {
  const conflictMap = new Map();
  activities.forEach(act => conflictMap.set(act.id, { tagConflict: false, venueConflict: false }));

  for (let i = 0; i < activities.length; i++) {
    for (let j = i + 1; j < activities.length; j++) {
      const a = activities[i];
      const b = activities[j];

      if (a.date !== b.date) continue;

      const aStart = timeToMins(a.startTime);
      const aEnd = timeToMins(a.endTime);
      const bStart = timeToMins(b.startTime);
      const bEnd = timeToMins(b.endTime);

      if (aStart < bEnd && bStart < aEnd) {
        const sharedTags = a.tags.filter(t => b.tags.includes(t));
        if (sharedTags.length > 0) {
          conflictMap.get(a.id).tagConflict = true;
          conflictMap.get(b.id).tagConflict = true;
        }

        const aVenues = parseVenues(a.venue).map(v => v.toLowerCase());
        const bVenues = parseVenues(b.venue).map(v => v.toLowerCase());
        const hasSharedVenue = aVenues.some(v => bVenues.includes(v));

        if (hasSharedVenue) {
          conflictMap.get(a.id).venueConflict = true;
          conflictMap.get(b.id).venueConflict = true;
        }
      }
    }
  }
  return conflictMap;
}

/**
 * Advanced SYP Sub-lane, Contiguous Merging & Non-Adjacent Linked Split Layout Engine
 */
function computeOverlappingDayLayouts(dayActivities, allTags = [], isAutoFitLanes = false) {
  if (!dayActivities || dayActivities.length === 0) return [];

  const doTimeOverlap = (a, b) => {
    const aStart = timeToMins(a.startTime);
    const aEnd = timeToMins(a.endTime);
    const bStart = timeToMins(b.startTime);
    const bEnd = timeToMins(b.endTime);
    return aStart < bEnd && bStart < aEnd;
  };

  const regularG11G12Acts = dayActivities.filter(act => {
    const hasG11G12 = act.tags && act.tags.some(t => t === 'Grade 11' || t === 'Grade 12');
    const hasSYP = act.tags && act.tags.some(t => SYP_TAGS.includes(t));
    return hasG11G12 && !hasSYP;
  });

  // Determine which SYP tags on this day are bumped into dedicated lanes due to regular G11/G12 overlap
  const bumpedSypTagsOnDay = new Set();
  dayActivities.forEach(act => {
    const actSypTags = act.tags ? act.tags.filter(t => SYP_TAGS.includes(t)) : [];
    actSypTags.forEach(sypTag => {
      if (regularG11G12Acts.some(gAct => doTimeOverlap(act, gAct))) {
        bumpedSypTagsOnDay.add(sypTag);
      }
    });
  });

  const sortedBumpedSypLanes = SYP_TAGS.filter(t => bumpedSypTagsOnDay.has(t));

  const nonGradeNonSypTags = new Set();
  dayActivities.forEach(act => {
    if (act.tags) {
      act.tags.forEach(t => {
        if (!FIXED_GRADE_TAGS.includes(t) && !SYP_TAGS.includes(t)) {
          nonGradeNonSypTags.add(t);
        }
      });
    }
  });

  const sortedOtherTags = Array.from(nonGradeNonSypTags).sort((a, b) => {
    const idxA = TAG_ORDER_PRIORITY.indexOf(a);
    const idxB = TAG_ORDER_PRIORITY.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  const allDayTracks = [...FIXED_GRADE_TAGS, ...sortedBumpedSypLanes, ...sortedOtherTags];

  const activeTagsOnDay = new Set();
  dayActivities.forEach(act => {
    if (act.tags) act.tags.forEach(t => activeTagsOnDay.add(t));
  });

  const hasNonBumpedSYP = dayActivities.some(act => {
    const actSypTags = act.tags ? act.tags.filter(t => SYP_TAGS.includes(t)) : [];
    return actSypTags.some(syp => !regularG11G12Acts.some(gAct => doTimeOverlap(act, gAct)));
  });

  const trackWeights = allDayTracks.map(trackTag => {
    if (isAutoFitLanes && FIXED_GRADE_TAGS.includes(trackTag)) {
      if ((trackTag === 'Grade 11' || trackTag === 'Grade 12') && hasNonBumpedSYP) {
        return 1;
      }
      return activeTagsOnDay.has(trackTag) ? 1 : 0;
    }
    return 1;
  });

  let totalWeight = trackWeights.reduce((sum, w) => sum + w, 0);
  if (totalWeight === 0) {
    for (let i = 0; i < trackWeights.length; i++) trackWeights[i] = 1;
    totalWeight = trackWeights.length;
  }

  const trackOffsets = [];
  const trackWidths = [];
  let currentOffset = 0;

  for (let i = 0; i < allDayTracks.length; i++) {
    const wPercent = (trackWeights[i] / totalWeight) * 100;
    trackOffsets.push(currentOffset);
    trackWidths.push(wPercent);
    currentOffset += wPercent;
  }

  const trackIndexMap = {};
  allDayTracks.forEach((t, idx) => { trackIndexMap[t] = idx; });

  const g11Idx = trackIndexMap['Grade 11'];
  const g12Idx = trackIndexMap['Grade 12'];
  const g11_12_left = trackOffsets[g11Idx];
  const g11_12_width = (trackOffsets[g12Idx] + trackWidths[g12Idx]) - g11_12_left;

  const sypSublaneWidth = g11_12_width / 3.0;
  const sypSublaneMap = {
    'SYP (Bio)': g11_12_left + 0 * sypSublaneWidth,
    'SYP (Chem)': g11_12_left + 1 * sypSublaneWidth,
    'SYP (Phys)': g11_12_left + 2 * sypSublaneWidth,
  };

  // Helper: Group sorted indices into contiguous runs (adjacent active lanes merge; non-adjacent split)
  const groupContiguousIndices = (indices) => {
    if (indices.length === 0) return [];
    const sorted = Array.from(new Set(indices)).sort((a, b) => a - b);
    const runs = [[sorted[0]]];
    for (let i = 1; i < sorted.length; i++) {
      const prevIdx = sorted[i - 1];
      const currIdx = sorted[i];
      let allIntermediateZero = true;
      for (let k = prevIdx + 1; k < currIdx; k++) {
        if (trackWeights[k] > 0) {
          allIntermediateZero = false;
          break;
        }
      }
      if (allIntermediateZero) {
        runs[runs.length - 1].push(currIdx);
      } else {
        runs.push([currIdx]);
      }
    }
    return runs;
  };

  const results = [];

  dayActivities.forEach(act => {
    const tagsInItem = act.tags || [];
    const sypTagsInAct = tagsInItem.filter(t => SYP_TAGS.includes(t));
    const nonSypTagsInAct = tagsInItem.filter(t => !SYP_TAGS.includes(t));

    const actSegments = [];

    if (sypTagsInAct.length > 0) {
      const isBumped = regularG11G12Acts.some(gAct => doTimeOverlap(act, gAct));
      if (isBumped) {
        const sypTrackIndices = sypTagsInAct
          .filter(t => t in trackIndexMap)
          .map(t => trackIndexMap[t]);
        const runs = groupContiguousIndices(sypTrackIndices);
        runs.forEach(run => {
          const minIdx = run[0];
          const maxIdx = run[run.length - 1];
          let width = 0;
          for (let k = minIdx; k <= maxIdx; k++) width += trackWidths[k];
          actSegments.push({
            left: trackOffsets[minIdx],
            width,
            _isBumped: true,
            _sypSplitTag: run.map(idx => allDayTracks[idx]).join('+')
          });
        });
      } else {
        const subIndices = sypTagsInAct
          .map(t => SYP_TAGS.indexOf(t))
          .filter(i => i !== -1)
          .sort((a, b) => a - b);

        if (subIndices.length > 0) {
          const subRuns = [[subIndices[0]]];
          for (let i = 1; i < subIndices.length; i++) {
            if (subIndices[i] === subIndices[i - 1] + 1) {
              subRuns[subRuns.length - 1].push(subIndices[i]);
            } else {
              subRuns.push([subIndices[i]]);
            }
          }
          subRuns.forEach(run => {
            const firstSub = SYP_TAGS[run[0]];
            const left = sypSublaneMap[firstSub] !== undefined ? sypSublaneMap[firstSub] : g11_12_left;
            const width = sypSublaneWidth * run.length;
            actSegments.push({
              left,
              width,
              _isBumped: false,
              _sypSplitTag: run.map(idx => SYP_TAGS[idx]).join('+')
            });
          });
        }
      }
    }

    if (nonSypTagsInAct.length > 0) {
      const trackIndices = nonSypTagsInAct
        .filter(t => t in trackIndexMap)
        .map(t => trackIndexMap[t]);

      if (trackIndices.length > 0) {
        const runs = groupContiguousIndices(trackIndices);
        runs.forEach(run => {
          const minIdx = run[0];
          const maxIdx = run[run.length - 1];
          let width = 0;
          for (let k = minIdx; k <= maxIdx; k++) width += trackWidths[k];
          actSegments.push({
            left: trackOffsets[minIdx],
            width,
            _isBumped: false
          });
        });
      } else if (actSegments.length === 0) {
        actSegments.push({ left: 0, width: 100, _isBumped: false });
      }
    } else if (actSegments.length === 0) {
      actSegments.push({ left: 0, width: 100, _isBumped: false });
    }

    const isSplitGroup = actSegments.length > 1;
    actSegments.forEach((seg, segIdx) => {
      results.push({
        ...act,
        left: seg.left,
        width: seg.width,
        _isBumped: seg._isBumped || false,
        _sypSplitTag: seg._sypSplitTag,
        _isLinkedSplit: isSplitGroup,
        _splitIndex: segIdx,
        _splitTotal: actSegments.length,
        _virtualKey: isSplitGroup ? `${act.id}__part__${segIdx}` : (seg._sypSplitTag ? `${act.id}__split__${seg._sypSplitTag}` : act.id)
      });
    });
  });

  return results;
}

function getMultiTagBackground(actTags, allTags) {
  if (!actTags || actTags.length === 0) return '#e5e7eb';
  const tagColors = actTags.map(tName => {
    const found = allTags.find(t => t.name === tName);
    return found ? found.color : '#cbd5e1';
  });

  if (tagColors.length === 1) return tagColors[0];

  return `linear-gradient(135deg, ${tagColors.join(', ')})`;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Sandbox Mirror States
  const [sandboxId, setSandboxId] = useState(() => extractSandboxIdFromHash());
  const [sandboxMeta, setSandboxMeta] = useState(null);
  const [sandboxNotFound, setSandboxNotFound] = useState(false);
  const [sandboxesList, setSandboxesList] = useState([]);
  const [isSandboxModalOpen, setIsSandboxModalOpen] = useState(false);
  const [newSandboxLabel, setNewSandboxLabel] = useState('');
  const [sandboxFeedback, setSandboxFeedback] = useState('');
  const [editingSandboxId, setEditingSandboxId] = useState(null);
  const [editingSandboxLabelInput, setEditingSandboxLabelInput] = useState('');

  const [activities, setActivities] = useState([]);
  const [tags, setTags] = useState(DEFAULT_TAGS);
  const [stemUnits, setStemUnits] = useState(DEFAULT_STEM_UNITS);
  const [savedVenues, setSavedVenues] = useState(DEFAULT_SAVED_VENUES);
  const [savePoints, setSavePoints] = useState([]);

  // Save Points Modal & Editing States
  const [isSavePointsModalOpen, setIsSavePointsModalOpen] = useState(false);
  const [newSavePointLabel, setNewSavePointLabel] = useState('');
  const [editingSavePointId, setEditingSavePointId] = useState(null);
  const [editingSavePointLabelInput, setEditingSavePointLabelInput] = useState('');
  const [savePointFeedback, setSavePointFeedback] = useState('');

  const [minimizedDayIds, setMinimizedDayIds] = useState([
    '2027-01-21', '2027-01-22', '2027-01-23', '2027-01-24', '2027-01-25', '2027-01-26', '2027-01-27'
  ]);
  const [autoFitLaneDayIds, setAutoFitLaneDayIds] = useState(EVENT_DATES.map(d => d.id));

  const [startDateFilter, setStartDateFilter] = useState('2027-01-20');
  const [endDateFilter, setEndDateFilter] = useState('2027-01-26');
  const [gridStartTime, setGridStartTime] = useState('07:00'); // 7:00 AM
  const [gridEndTime, setGridEndTime] = useState('17:00');   // 5:00 PM
  const [isRangeSettingsOpen, setIsRangeSettingsOpen] = useState(false);

  const [gridWidthScale, setGridWidthScale] = useState(300);
  const [gridHeightScale, setGridHeightScale] = useState(100);

  const [hoverPopover, setHoverPopover] = useState(null);
  const [hoveredActId, setHoveredActId] = useState(null);
  const hoverTimerRef = useRef(null);
  const popoverLeaveTimerRef = useRef(null);

  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const dragSnapshotRef = useRef(null);

  const currentStartMins = useMemo(() => timeToMins(gridStartTime), [gridStartTime]);
  const currentEndMins = useMemo(() => Math.max(timeToMins(gridEndTime), currentStartMins + 60), [gridEndTime, currentStartMins]);
  const totalGridMins = useMemo(() => currentEndMins - currentStartMins, [currentStartMins, currentEndMins]);

  const timeRangeRef = useRef({ startMins: 420, endMins: 1020, totalMins: 600 });
  useEffect(() => {
    timeRangeRef.current = {
      startMins: currentStartMins,
      endMins: currentEndMins,
      totalMins: totalGridMins
    };
  }, [currentStartMins, currentEndMins, totalGridMins]);

  const displayedDates = useMemo(() => {
    return EVENT_DATES.filter(d => d.id >= startDateFilter && d.id <= endDateFilter);
  }, [startDateFilter, endDateFilter]);

  const emptyDayIds = useMemo(() => {
    return displayedDates
      .filter(d => activities.filter(a => a.date === d.id).length === 0)
      .map(d => d.id);
  }, [displayedDates, activities]);

  const gridColumnsTemplate = useMemo(() => {
    const colSpecs = displayedDates.map(d =>
      minimizedDayIds.includes(d.id) ? '48px' : 'minmax(120px, 1fr)'
    );
    return `80px ${colSpecs.join(' ')}`;
  }, [displayedDates, minimizedDayIds]);

  const activitiesRef = useRef(activities);
  useEffect(() => {
    activitiesRef.current = activities;
  }, [activities]);

  const tagsRef = useRef(tags);
  useEffect(() => {
    tagsRef.current = tags;
  }, [tags]);

  const stemUnitsRef = useRef(stemUnits);
  useEffect(() => {
    stemUnitsRef.current = stemUnits;
  }, [stemUnits]);

  const savedVenuesRef = useRef(savedVenues);
  useEffect(() => {
    savedVenuesRef.current = savedVenues;
  }, [savedVenues]);

  const savePointsRef = useRef(savePoints);
  useEffect(() => {
    savePointsRef.current = savePoints;
  }, [savePoints]);

  const sandboxIdRef = useRef(sandboxId);
  useEffect(() => {
    sandboxIdRef.current = sandboxId;
  }, [sandboxId]);

  const [syncStatus, setSyncStatus] = useState('connecting');
  const [isReadOnly, setIsReadOnly] = useState(true);
  const [readOnlyBanner, setReadOnlyBanner] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isQuickStartOpen, setIsQuickStartOpen] = useState(false);
  const [isAdminManualOpen, setIsAdminManualOpen] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  // Permission Flags
  const isAdmin = Boolean(currentUser);
  const isSandboxMode = Boolean(sandboxId);
  const canEditActivities = !isReadOnly; // True for Admin OR Sandbox recipient
  const canEditStructure = isAdmin && !isSandboxMode && !isReadOnly; // Locks Tags, STEM Units & Save Points in Sandbox/ReadOnly

  // Mobile View-Only States (strictly isolated to < 768px && isReadOnly && !isSandboxMode)
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const [mobileSelectedDay, setMobileSelectedDay] = useState('2027-01-20');
  const [mobileViewMode, setMobileViewMode] = useState('agenda'); // 'agenda' | 'timeline'
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileSelectedActivity, setMobileSelectedActivity] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = (e) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const isMobileReadOnly = isMobileViewport && isReadOnly && !isSandboxMode;

  // Automatically pick the first day that has activities on mobile if current day is empty
  useEffect(() => {
    if (activities.length > 0 && !activities.some(a => a.date === mobileSelectedDay)) {
      const firstActive = EVENT_DATES.find(d => activities.some(a => a.date === d.id));
      if (firstActive) setMobileSelectedDay(firstActive.id);
    }
  }, [activities, mobileSelectedDay]);

  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagFilters, setSelectedTagFilters] = useState([]);
  const [selectedStemFilters, setSelectedStemFilters] = useState([]);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const filterMenuRef = useRef(null);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedActIds, setSelectedActIds] = useState(new Set());

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [expandedDay, setExpandedDay] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [editingTagId, setEditingTagId] = useState(null);
  const [tagNameInput, setTagNameInput] = useState('');
  const [tagColorInput, setTagColorInput] = useState('#93c5fd');

  const [draggedTagIndex, setDraggedTagIndex] = useState(null);
  const [dragOverTagIndex, setDragOverTagIndex] = useState(null);
  const [draggedStemIndex, setDraggedStemIndex] = useState(null);
  const [dragOverStemIndex, setDragOverStemIndex] = useState(null);

  // Activity Form State (including Multi-Venue Chips & Custom Dropdown)
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('2027-01-20');
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('09:00');
  const [formVenues, setFormVenues] = useState([]);
  const [venueInputText, setVenueInputText] = useState('');
  const [isVenueDropdownOpen, setIsVenueDropdownOpen] = useState(false);
  const venueDropdownRef = useRef(null);
  const [formDescription, setFormDescription] = useState('');
  const [formTags, setFormTags] = useState([]);
  const [formStemUnits, setFormStemUnits] = useState([]);
  const [formPax, setFormPax] = useState('');

  const [draggingAct, setDraggingAct] = useState(null);

  const liveShareUrl = useMemo(() => {
    return 'https://ymsat2027-sched.vercel.app/#mode=view';
  }, []);

  const iframeEmbedCode = useMemo(() => {
    return `<iframe src="${liveShareUrl}" width="100%" height="800px" frameborder="0" style="border:0;" allowfullscreen></iframe>`;
  }, [liveShareUrl]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      const hash = window.location.hash;
      const detectedSandbox = extractSandboxIdFromHash();
      const isHashViewOnly = hash.includes('mode=view') || hash.includes('mode=readonly');

      if (!user) {
        setIsAdminManualOpen(false);
      }

      if (detectedSandbox) {
        setIsReadOnly(false);
      } else if (!user || isHashViewOnly) {
        setIsReadOnly(true);
      } else {
        setIsReadOnly(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, loginEmail, loginPassword);
      setIsLoginModalOpen(false);
      setLoginEmail('');
      setLoginPassword('');
    } catch (err) {
      alert("Invalid admin email or password.");
    }
  };

  const handleAdminLogout = () => {
    setIsAdminManualOpen(false);
    signOut(auth);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target)) {
        setIsFilterMenuOpen(false);
      }
      if (venueDropdownRef.current && !venueDropdownRef.current.contains(e.target)) {
        setIsVenueDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleMinimizeDay = (dayId) => {
    setMinimizedDayIds(prev =>
      prev.includes(dayId) ? prev.filter(id => id !== dayId) : [...prev, dayId]
    );
  };

  const toggleAutoFitDayLanes = (dayId) => {
    setAutoFitLaneDayIds(prev =>
      prev.includes(dayId) ? prev.filter(id => id !== dayId) : [...prev, dayId]
    );
  };

  const handleResetWidths = () => {
    setMinimizedDayIds([]);
    setAutoFitLaneDayIds([]);
  };

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      const detectedSandbox = extractSandboxIdFromHash();
      setSandboxId(detectedSandbox);
      setUndoStack([]);
      setRedoStack([]);
      setBatchMode(false);
      setSelectedActIds(new Set());

      if (detectedSandbox) {
        setIsReadOnly(false);
        setReadOnlyBanner(false);
        setIsQuickStartOpen(false);
      } else if (hash.includes('mode=view') || hash.includes('mode=readonly')) {
        setIsReadOnly(true);
        setReadOnlyBanner(true);
        setIsQuickStartOpen(true);
      } else {
        if (!currentUser) {
          setIsReadOnly(true);
        } else {
          setIsReadOnly(false);
        }
        setReadOnlyBanner(false);
        setIsQuickStartOpen(false);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [currentUser]);

  // Subscribe to either Master Schedule (`schedules/ymsat2027`) OR Active Sandbox (`sandboxes/{sandboxId}`)
  useEffect(() => {
    setSyncStatus('connecting');
    setSandboxNotFound(false);

    const docRef = sandboxId
      ? doc(db, "sandboxes", sandboxId)
      : doc(db, "schedules", FIREBASE_DOC_PATH);

    const unsubscribe = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setSandboxNotFound(false);

          if (sandboxId) {
            setSandboxMeta({
              id: docSnap.id,
              label: data.label || 'Untitled Sandbox',
              createdAt: data.createdAt || '',
              updatedAt: data.updatedAt || ''
            });
          } else {
            setSandboxMeta(null);
          }

          if (Array.isArray(data.activities)) {
            setActivities(data.activities);
            const emptyIds = EVENT_DATES
              .filter(d => data.activities.filter(a => a.date === d.id).length === 0)
              .map(d => d.id);
            setMinimizedDayIds(emptyIds);
          }
          if (Array.isArray(data.tags)) setTags(data.tags);
          if (Array.isArray(data.stemUnits)) setStemUnits(data.stemUnits);
          if (!sandboxId && Array.isArray(data.savePoints)) {
            setSavePoints(data.savePoints);
          }

          if (Array.isArray(data.savedVenues)) {
            setSavedVenues(data.savedVenues);
          } else if (Array.isArray(data.activities)) {
            const venueSet = new Set();
            data.activities.forEach(a => parseVenues(a.venue).forEach(v => venueSet.add(v)));
            setSavedVenues(Array.from(venueSet));
          }

          setSyncStatus('synced');
        } else if (sandboxId) {
          setSandboxNotFound(true);
          setSyncStatus('local');
        } else if (!isReadOnly) {
          const initialData = {
            activities: DEFAULT_INITIAL_ACTIVITIES,
            tags: DEFAULT_TAGS,
            stemUnits: DEFAULT_STEM_UNITS,
            savedVenues: DEFAULT_SAVED_VENUES,
            savePoints: [],
            createdAt: new Date().toISOString()
          };
          setDoc(docRef, initialData)
            .then(() => {
              setActivities(DEFAULT_INITIAL_ACTIVITIES);
              setSavedVenues(DEFAULT_SAVED_VENUES);
              setSavePoints([]);
              setSyncStatus('synced');
            })
            .catch(() => setSyncStatus('local'));
        }
      },
      (error) => {
        console.warn("Firestore subscription fallback to local cache:", error);
        setSyncStatus('local');
        if (!sandboxId) {
          const localData = localStorage.getItem('ymsat_2027_schedule');
          if (localData) {
            try {
              const parsed = JSON.parse(localData);
              const loadedActs = parsed.activities || DEFAULT_INITIAL_ACTIVITIES;
              setActivities(loadedActs);
              setTags(parsed.tags || DEFAULT_TAGS);
              setStemUnits(parsed.stemUnits || DEFAULT_STEM_UNITS);
              setSavePoints(Array.isArray(parsed.savePoints) ? parsed.savePoints : []);
              if (Array.isArray(parsed.savedVenues)) {
                setSavedVenues(parsed.savedVenues);
              } else {
                const venueSet = new Set();
                loadedActs.forEach(a => parseVenues(a.venue).forEach(v => venueSet.add(v)));
                setSavedVenues(Array.from(venueSet));
              }
            } catch (e) {
              setActivities(DEFAULT_INITIAL_ACTIVITIES);
              setSavedVenues(DEFAULT_SAVED_VENUES);
              setSavePoints([]);
            }
          } else {
            setActivities(DEFAULT_INITIAL_ACTIVITIES);
            setSavedVenues(DEFAULT_SAVED_VENUES);
            setSavePoints([]);
          }
        }
      }
    );

    return () => unsubscribe();
  }, [isReadOnly, sandboxId]);

  // Admin-only listener for all generated sandboxes
  useEffect(() => {
    if (!isAdmin) {
      setSandboxesList([]);
      return;
    }

    const q = query(collection(db, "sandboxes"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
        setSandboxesList(list);
      },
      (err) => {
        console.warn("Unable to load sandboxes list:", err);
      }
    );

    return () => unsubscribe();
  }, [isAdmin]);

  useEffect(() => {
    if (!sandboxId && (activities.length > 0 || savePoints.length > 0)) {
      localStorage.setItem('ymsat_2027_schedule', JSON.stringify({
        activities,
        tags,
        stemUnits,
        savedVenues,
        savePoints
      }));
    }
  }, [activities, tags, stemUnits, savedVenues, savePoints, sandboxId]);

  const handleActivityMouseEnter = (e, act) => {
    setHoveredActId(act.id);
    if (draggingAct || isMobileReadOnly) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (popoverLeaveTimerRef.current) clearTimeout(popoverLeaveTimerRef.current);

    const rect = e.currentTarget.getBoundingClientRect();

    hoverTimerRef.current = setTimeout(() => {
      const popoverWidth = 280;
      const popoverHeight = 320;

      let x = rect.right + 10;
      if (x + popoverWidth > window.innerWidth) {
        x = Math.max(10, rect.left - popoverWidth - 10);
      }

      let y = Math.max(10, Math.min(rect.top, window.innerHeight - popoverHeight - 10));

      setHoverPopover({
        act,
        x,
        y
      });
    }, 1000);
  };

  const handleActivityMouseLeave = () => {
    setHoveredActId(null);
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    popoverLeaveTimerRef.current = setTimeout(() => {
      setHoverPopover(null);
    }, 250);
  };

  const handlePopoverMouseEnter = () => {
    if (popoverLeaveTimerRef.current) {
      clearTimeout(popoverLeaveTimerRef.current);
      popoverLeaveTimerRef.current = null;
    }
  };

  const handlePopoverMouseLeave = () => {
    setHoverPopover(null);
  };

  const saveToCloud = async (
    newActivities,
    newTags = tagsRef.current,
    newStemUnits = stemUnitsRef.current,
    recordHistory = true,
    newSavedVenues = savedVenuesRef.current,
    newSavePoints = savePointsRef.current
  ) => {
    if (isReadOnly) return;

    const activeSandboxId = sandboxIdRef.current;

    if (recordHistory) {
      const snapshotToPush = dragSnapshotRef.current || {
        activities: [...activitiesRef.current],
        tags: [...tagsRef.current],
        stemUnits: [...stemUnitsRef.current],
        savedVenues: [...savedVenuesRef.current]
      };
      setUndoStack(prev => [...prev.slice(-9), snapshotToPush]);
      setRedoStack([]);
      dragSnapshotRef.current = null;
    }

    setActivities(newActivities);
    if (!activeSandboxId) {
      setTags(newTags);
      setStemUnits(newStemUnits);
      setSavePoints(newSavePoints);
    }
    setSavedVenues(newSavedVenues);

    try {
      if (activeSandboxId) {
        // Sandbox mode: only activities & savedVenues can be modified; tags & stemUnits remain locked
        const sandboxRef = doc(db, "sandboxes", activeSandboxId);
        await setDoc(sandboxRef, {
          activities: newActivities,
          savedVenues: newSavedVenues,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } else {
        // Master schedule mode
        const docRef = doc(db, "schedules", FIREBASE_DOC_PATH);
        await setDoc(docRef, {
          activities: newActivities,
          tags: newTags,
          stemUnits: newStemUnits,
          savedVenues: newSavedVenues,
          savePoints: newSavePoints,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
      setSyncStatus('synced');
    } catch (err) {
      console.warn("Failed saving to Firestore, local state preserved:", err);
      setSyncStatus('local');
    }
  };

  // =========================================================================
  // SANDBOX MIRROR MANAGEMENT (Admin Create, Inspect, Rename, Delete, Apply)
  // =========================================================================
  const showSandboxToast = (msg) => {
    setSandboxFeedback(msg);
    setTimeout(() => {
      setSandboxFeedback('');
    }, 3500);
  };

  const getSandboxShareUrl = (id) => {
    if (typeof window === 'undefined') return `https://ymsat2027-sched.vercel.app/#sandbox=${id}`;
    return `${window.location.origin}${window.location.pathname}#sandbox=${id}`;
  };

  const handleCreateSandbox = async (e) => {
    e.preventDefault();
    if (!isAdmin || isSandboxMode) return;

    const label = newSandboxLabel.trim() || `Sandbox Copy #${sandboxesList.length + 1}`;
    const newSandboxRef = doc(collection(db, "sandboxes"));
    const nowIso = new Date().toISOString();

    const clonedActivities = JSON.parse(JSON.stringify(activitiesRef.current));
    const clonedTags = JSON.parse(JSON.stringify(tagsRef.current));
    const clonedStemUnits = [...stemUnitsRef.current];
    const clonedSavedVenues = [...savedVenuesRef.current];

    try {
      await setDoc(newSandboxRef, {
        label,
        createdAt: nowIso,
        updatedAt: nowIso,
        activities: clonedActivities,
        tags: clonedTags,
        stemUnits: clonedStemUnits,
        savedVenues: clonedSavedVenues
      });

      const shareUrl = getSandboxShareUrl(newSandboxRef.id);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      setNewSandboxLabel('');
      showSandboxToast(`Created "${label}" & copied link to clipboard!`);
    } catch (err) {
      console.error("Failed to create sandbox:", err);
      alert("Could not create sandbox link. Please ensure Firestore rules allow writes to 'sandboxes'.");
    }
  };

  const handleApplySandboxToMaster = () => {
    if (!isAdmin || !sandboxId) return;

    const label = sandboxMeta?.label || 'this sandbox';
    setConfirmDialog({
      title: `Apply "${label}" to Master Schedule`,
      message: `Overwrite the MASTER schedule's activities with the ${activities.length} activity(ies) from "${label}"? (Tip: You can create a Save Point on the Master Schedule first if you want a backup.)`,
      onConfirm: async () => {
        try {
          const masterRef = doc(db, "schedules", FIREBASE_DOC_PATH);
          const clonedActivities = JSON.parse(JSON.stringify(activitiesRef.current));
          const mergedVenues = Array.from(new Set([
            ...savedVenuesRef.current,
            ...clonedActivities.flatMap(a => parseVenues(a.venue))
          ]));

          await setDoc(masterRef, {
            activities: clonedActivities,
            savedVenues: mergedVenues,
            updatedAt: new Date().toISOString()
          }, { merge: true });

          setConfirmDialog(null);
          window.location.hash = '';
          alert(`Successfully applied "${label}" to the Master Schedule!`);
        } catch (err) {
          console.error("Failed applying sandbox to master:", err);
          alert("Failed to apply sandbox changes to Master Schedule.");
          setConfirmDialog(null);
        }
      }
    });
  };

  const handleStartRenameSandbox = (sb) => {
    setEditingSandboxId(sb.id);
    setEditingSandboxLabelInput(sb.label || '');
  };

  const handleSaveRenameSandbox = async (sbId) => {
    const trimmed = editingSandboxLabelInput.trim();
    if (!trimmed || !isAdmin) {
      setEditingSandboxId(null);
      return;
    }
    try {
      await setDoc(doc(db, "sandboxes", sbId), { label: trimmed }, { merge: true });
      if (sandboxId === sbId && sandboxMeta) {
        setSandboxMeta({ ...sandboxMeta, label: trimmed });
      }
      setEditingSandboxId(null);
      showSandboxToast('Sandbox label updated');
    } catch (err) {
      console.warn("Failed to rename sandbox:", err);
    }
  };

  const handleDeleteSandbox = (sb) => {
    if (!isAdmin) return;
    setConfirmDialog({
      title: `Delete Sandbox "${sb.label || 'Untitled'}"`,
      message: 'Permanently delete this sandbox mirror link? Anyone with this link will no longer be able to view or edit it. Your Master Schedule will not be affected.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "sandboxes", sb.id));
          if (sandboxId === sb.id) {
            window.location.hash = '';
          }
          if (editingSandboxId === sb.id) setEditingSandboxId(null);
          setConfirmDialog(null);
          showSandboxToast(`Deleted "${sb.label || 'Untitled'}"`);
        } catch (err) {
          console.warn("Failed to delete sandbox:", err);
          setConfirmDialog(null);
        }
      }
    });
  };

  // =========================================================================
  // SAVE POINTS MANAGEMENT (Up to 20 Labeled Points, Unlimited Non-Destructive Reverts)
  // =========================================================================
  const showSavePointToast = (msg) => {
    setSavePointFeedback(msg);
    setTimeout(() => {
      setSavePointFeedback('');
    }, 3000);
  };

  const handleCreateSavePoint = (e) => {
    e.preventDefault();
    if (!canEditStructure) return;

    if (savePoints.length >= MAX_SAVE_POINTS) {
      alert(`Maximum of ${MAX_SAVE_POINTS} save points reached. Delete an older save point to create a new one.`);
      return;
    }

    const defaultLabel = `Save Point #${savePoints.length + 1}`;
    const finalLabel = newSavePointLabel.trim() || defaultLabel;

    const clonedActivities = JSON.parse(JSON.stringify(activitiesRef.current));
    const clonedTags = JSON.parse(JSON.stringify(tagsRef.current));
    const clonedStemUnits = [...stemUnitsRef.current];
    const clonedSavedVenues = [...savedVenuesRef.current];

    const newPoint = {
      id: `sp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      label: finalLabel,
      createdAt: new Date().toISOString(),
      activityCount: clonedActivities.length,
      snapshot: {
        activities: clonedActivities,
        tags: clonedTags,
        stemUnits: clonedStemUnits,
        savedVenues: clonedSavedVenues
      }
    };

    const updatedSavePoints = [newPoint, ...savePointsRef.current];
    saveToCloud(
      activitiesRef.current,
      tagsRef.current,
      stemUnitsRef.current,
      false,
      savedVenuesRef.current,
      updatedSavePoints
    );
    setNewSavePointLabel('');
    showSavePointToast(`Saved "${finalLabel}"!`);
  };

  const handleRevertToSavePoint = (point) => {
    if (!canEditStructure || !point?.snapshot) return;

    setConfirmDialog({
      title: `Revert to "${point.label}"`,
      message: `Restore the schedule state saved on ${formatSaveTimestamp(point.createdAt)} (${point.activityCount} activities)? Your save point will remain intact so you can revert to it again anytime.`,
      onConfirm: () => {
        const restoredActivities = JSON.parse(JSON.stringify(point.snapshot.activities || []));
        const restoredTags = JSON.parse(JSON.stringify(point.snapshot.tags || DEFAULT_TAGS));
        const restoredStemUnits = Array.isArray(point.snapshot.stemUnits)
          ? [...point.snapshot.stemUnits]
          : [...DEFAULT_STEM_UNITS];
        const restoredSavedVenues = Array.isArray(point.snapshot.savedVenues)
          ? [...point.snapshot.savedVenues]
          : [...savedVenuesRef.current];

        saveToCloud(
          restoredActivities,
          restoredTags,
          restoredStemUnits,
          true,
          restoredSavedVenues,
          savePointsRef.current
        );
        setConfirmDialog(null);
        showSavePointToast(`Reverted to "${point.label}"`);
      }
    });
  };

  const handleStartRenameSavePoint = (point) => {
    setEditingSavePointId(point.id);
    setEditingSavePointLabelInput(point.label);
  };

  const handleSaveRenameSavePoint = (pointId) => {
    const trimmed = editingSavePointLabelInput.trim();
    if (!trimmed) {
      setEditingSavePointId(null);
      return;
    }
    const updatedSavePoints = savePointsRef.current.map(sp =>
      sp.id === pointId ? { ...sp, label: trimmed } : sp
    );
    saveToCloud(
      activitiesRef.current,
      tagsRef.current,
      stemUnitsRef.current,
      false,
      savedVenuesRef.current,
      updatedSavePoints
    );
    setEditingSavePointId(null);
    showSavePointToast('Label updated');
  };

  const handleDeleteSavePoint = (point) => {
    setConfirmDialog({
      title: `Delete Save Point "${point.label}"`,
      message: 'Remove this save point permanently? Your current active schedule will not be changed.',
      onConfirm: () => {
        const updatedSavePoints = savePointsRef.current.filter(sp => sp.id !== point.id);
        saveToCloud(
          activitiesRef.current,
          tagsRef.current,
          stemUnitsRef.current,
          false,
          savedVenuesRef.current,
          updatedSavePoints
        );
        if (editingSavePointId === point.id) setEditingSavePointId(null);
        setConfirmDialog(null);
        showSavePointToast(`Deleted "${point.label}"`);
      }
    });
  };

  const handleCopyActivity = (actToCopy) => {
    if (!canEditActivities) return;
    const newAct = {
      ...actToCopy,
      id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: `${actToCopy.title} (Copy)`
    };
    saveToCloud([...activitiesRef.current, newAct]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !canEditActivities) return;

    const previousState = undoStack[undoStack.length - 1];
    const newUndoStack = undoStack.slice(0, undoStack.length - 1);

    const currentState = {
      activities: [...activitiesRef.current],
      tags: [...tagsRef.current],
      stemUnits: [...stemUnitsRef.current],
      savedVenues: [...savedVenuesRef.current]
    };

    setRedoStack(prev => [...prev.slice(-9), currentState]);
    setUndoStack(newUndoStack);

    saveToCloud(
      previousState.activities,
      previousState.tags,
      previousState.stemUnits,
      false,
      previousState.savedVenues || savedVenuesRef.current
    );
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !canEditActivities) return;

    const nextState = redoStack[redoStack.length - 1];
    const newRedoStack = redoStack.slice(0, redoStack.length - 1);

    const currentState = {
      activities: [...activitiesRef.current],
      tags: [...tagsRef.current],
      stemUnits: [...stemUnitsRef.current],
      savedVenues: [...savedVenuesRef.current]
    };

    setUndoStack(prev => [...prev.slice(-9), currentState]);
    setRedoStack(newRedoStack);

    saveToCloud(
      nextState.activities,
      nextState.tags,
      nextState.stemUnits,
      false,
      nextState.savedVenues || savedVenuesRef.current
    );
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!canEditActivities) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoStack, redoStack, canEditActivities]);

  useEffect(() => {
    if (!draggingAct || !canEditActivities) return;

    const handleGlobalMouseMove = (e) => {
      const columnEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-day-column="true"]');
      if (!columnEl) return;

      const dayId = columnEl.getAttribute('data-day-id');
      const rect = columnEl.getBoundingClientRect();
      const offsetY = e.clientY - rect.top;
      const percentage = Math.max(0, Math.min(1, offsetY / rect.height));

      const { startMins, endMins, totalMins } = timeRangeRef.current;
      const currentMins = snapTo5Mins(startMins + percentage * totalMins);

      if (draggingAct.isResize) {
        const newEndMins = Math.max(draggingAct.initialStartMins + 15, Math.min(endMins, currentMins));
        const newEndTime = minsToTime(newEndMins);

        setActivities(prev => prev.map(a => a.id === draggingAct.actId ? { ...a, endTime: newEndTime } : a));
      } else {
        const duration = draggingAct.initialEndMins - draggingAct.initialStartMins;
        let newStartMins = snapTo5Mins(currentMins - draggingAct.grabOffsetMins);

        if (newStartMins < startMins) newStartMins = startMins;
        if (newStartMins + duration > endMins) newStartMins = endMins - duration;

        const newEndMins = newStartMins + duration;

        setActivities(prev => prev.map(a => a.id === draggingAct.actId ? {
          ...a,
          date: dayId,
          startTime: minsToTime(newStartMins),
          endTime: minsToTime(newEndMins)
        } : a));
      }
    };

    const handleGlobalMouseUp = () => {
      setDraggingAct(null);
      saveToCloud(activitiesRef.current);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [draggingAct, canEditActivities]);

  const startCreateTag = () => {
    setEditingTagId(null);
    setTagNameInput('');
    setTagColorInput('#93c5fd');
  };

  const startEditTag = (tag) => {
    setEditingTagId(tag.id);
    setTagNameInput(tag.name);
    setTagColorInput(tag.color);
  };

  const handleSaveTag = (e) => {
    e.preventDefault();
    if (!canEditStructure || !tagNameInput.trim()) return;

    const newName = tagNameInput.trim();

    if (editingTagId) {
      const oldTag = tags.find(t => t.id === editingTagId);
      const oldName = oldTag ? oldTag.name : '';

      const updatedTags = tags.map(t => t.id === editingTagId ? { ...t, name: newName, color: tagColorInput } : t);

      let updatedActivities = activities;
      if (oldName && oldName !== newName) {
        updatedActivities = activities.map(act => ({
          ...act,
          tags: act.tags.map(t => t === oldName ? newName : t)
        }));
        setSelectedTagFilters(prev => prev.map(t => t === oldName ? newName : t));
      }

      saveToCloud(updatedActivities, updatedTags);
    } else {
      if (tags.some(t => t.name.toLowerCase() === newName.toLowerCase())) {
        alert("A tag with this name already exists.");
        return;
      }
      const newTag = {
        id: `tag-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
        name: newName,
        color: tagColorInput
      };
      const updatedTags = [...tags, newTag];
      saveToCloud(activities, updatedTags);
    }

    startCreateTag();
  };

  const handleDeleteTag = (tagId, tagName) => {
    if (!canEditStructure) return;
    setConfirmDialog({
      title: `Delete Tag "${tagName}"`,
      message: `Are you sure you want to delete this tag? It will be removed from all assigned activities.`,
      onConfirm: () => {
        const updatedTags = tags.filter(t => t.id !== tagId);
        const updatedActivities = activities.map(act => ({
          ...act,
          tags: act.tags.filter(t => t !== tagName)
        }));
        setSelectedTagFilters(prev => prev.filter(t => t !== tagName));
        saveToCloud(updatedActivities, updatedTags);
        if (editingTagId === tagId) startCreateTag();
        setConfirmDialog(null);
      }
    });
  };

  const handleTagDragStart = (e, index) => {
    if (!canEditStructure) return;
    setDraggedTagIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTagDragOver = (e, index) => {
    e.preventDefault();
    if (dragOverTagIndex !== index) {
      setDragOverTagIndex(index);
    }
  };

  const handleTagDrop = (e, targetIndex) => {
    e.preventDefault();
    if (!canEditStructure || draggedTagIndex === null || draggedTagIndex === targetIndex) {
      setDraggedTagIndex(null);
      setDragOverTagIndex(null);
      return;
    }

    const updatedTags = [...tags];
    const [movedTag] = updatedTags.splice(draggedTagIndex, 1);
    updatedTags.splice(targetIndex, 0, movedTag);

    setDraggedTagIndex(null);
    setDragOverTagIndex(null);
    saveToCloud(activities, updatedTags);
  };

  const handleMoveStemUnit = (fromIdx, toIdx) => {
    if (!canEditStructure || toIdx < 0 || toIdx >= stemUnits.length) return;
    const updated = [...stemUnits];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    saveToCloud(activities, tags, updated);
  };

  const handleStemDragStart = (e, index) => {
    if (!canEditStructure) return;
    setDraggedStemIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleStemDragOver = (e, index) => {
    e.preventDefault();
    if (dragOverStemIndex !== index) {
      setDragOverStemIndex(index);
    }
  };

  const handleStemDrop = (e, targetIndex) => {
    e.preventDefault();
    if (!canEditStructure || draggedStemIndex === null || draggedStemIndex === targetIndex) {
      setDraggedStemIndex(null);
      setDragOverStemIndex(null);
      return;
    }

    const updated = [...stemUnits];
    const [moved] = updated.splice(draggedStemIndex, 1);
    updated.splice(targetIndex, 0, moved);

    setDraggedStemIndex(null);
    setDragOverStemIndex(null);
    saveToCloud(activities, tags, updated);
  };

  // Multi-venue helper functions
  const addVenueChipsFromString = (rawText) => {
    const candidates = rawText
      .split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    if (candidates.length === 0) return;

    setFormVenues(prev => {
      const next = [...prev];
      candidates.forEach(cand => {
        if (!next.some(v => v.toLowerCase() === cand.toLowerCase())) {
          next.push(cand);
        }
      });
      return next;
    });
    setVenueInputText('');
  };

  const handleVenueInputChange = (e) => {
    const val = e.target.value;
    if (val.includes(',')) {
      const parts = val.split(',');
      const remaining = parts.pop();
      const completed = parts.join(',');
      addVenueChipsFromString(completed);
      setVenueInputText(remaining);
    } else {
      setVenueInputText(val);
    }
    setIsVenueDropdownOpen(true);
  };

  const handleVenueInputKeyDown = (e) => {
    if (e.key === 'Enter' && venueInputText.trim()) {
      e.preventDefault();
      addVenueChipsFromString(venueInputText);
    } else if (e.key === 'Backspace' && venueInputText === '' && formVenues.length > 0) {
      setFormVenues(prev => prev.slice(0, -1));
    } else if (e.key === 'Escape') {
      setIsVenueDropdownOpen(false);
    }
  };

  const handleSelectVenueFromDropdown = (venueName) => {
    setFormVenues(prev => {
      if (prev.some(v => v.toLowerCase() === venueName.toLowerCase())) return prev;
      return [...prev, venueName];
    });
    setVenueInputText('');
    setIsVenueDropdownOpen(false);
  };

  const handleRemoveVenueChip = (venueToRemove) => {
    setFormVenues(prev => prev.filter(v => v !== venueToRemove));
  };

  const handleDeleteSavedVenue = (e, venueToDelete) => {
    e.stopPropagation();
    const updatedSavedVenues = savedVenues.filter(
      v => v.toLowerCase() !== venueToDelete.toLowerCase()
    );
    saveToCloud(activities, tags, stemUnits, true, updatedSavedVenues);
  };

  const openAddActivityModal = (defaultDate = '2027-01-20', defaultStart = '08:00') => {
    if (!canEditActivities) return;
    setEditingActivity(null);
    setFormTitle('');
    setFormDate(defaultDate);
    setFormStartTime(defaultStart);
    const endMins = Math.min(timeToMins(defaultStart) + 60, currentEndMins);
    setFormEndTime(minsToTime(endMins));
    setFormVenues([]);
    setVenueInputText('');
    setIsVenueDropdownOpen(false);
    setFormDescription('');
    setFormTags([]);
    setFormStemUnits([]);
    setFormPax('');
    setIsActivityModalOpen(true);
  };

  const openEditActivityModal = (act) => {
    if (!canEditActivities) return;
    setEditingActivity(act);
    setFormTitle(act.title);
    setFormDate(act.date);
    setFormStartTime(act.startTime);
    setFormEndTime(act.endTime);
    setFormVenues(parseVenues(act.venue));
    setVenueInputText('');
    setIsVenueDropdownOpen(false);
    setFormDescription(act.description || '');
    setFormTags(act.tags || []);
    setFormStemUnits(act.stemUnits || []);
    setFormPax(act.pax !== undefined && act.pax !== null ? String(act.pax) : '');
    setIsActivityModalOpen(true);
  };

  const handleSaveActivity = (e) => {
    e.preventDefault();
    if (!canEditActivities || !formTitle.trim()) return;

    const startMins = timeToMins(formStartTime);
    const endMins = timeToMins(formEndTime);

    if (endMins <= startMins) {
      alert("End time must be after start time.");
      return;
    }

    const finalVenues = [...formVenues];
    if (venueInputText.trim()) {
      venueInputText
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .forEach(v => {
          if (!finalVenues.some(existing => existing.toLowerCase() === v.toLowerCase())) {
            finalVenues.push(v);
          }
        });
    }

    const updatedSavedVenues = [...savedVenues];
    finalVenues.forEach(v => {
      if (!updatedSavedVenues.some(existing => existing.toLowerCase() === v.toLowerCase())) {
        updatedSavedVenues.push(v);
      }
    });

    const newAct = {
      id: editingActivity ? editingActivity.id : `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: formTitle.trim(),
      date: formDate,
      startTime: formStartTime,
      endTime: formEndTime,
      venue: finalVenues.join(', '),
      description: formDescription.trim(),
      tags: formTags,
      stemUnits: formStemUnits,
      pax: formPax.trim()
    };

    let updatedList;
    if (editingActivity) {
      updatedList = activities.map(a => a.id === editingActivity.id ? newAct : a);
    } else {
      updatedList = [...activities, newAct];
    }

    saveToCloud(updatedList, tags, stemUnits, true, updatedSavedVenues);
    setIsActivityModalOpen(false);
  };

  const handleDeleteActivity = (actId) => {
    if (!canEditActivities) return;
    setConfirmDialog({
      title: "Delete Activity",
      message: "Are you sure you want to delete this activity? This action will sync across all connected clients.",
      onConfirm: () => {
        const updated = activities.filter(a => a.id !== actId);
        saveToCloud(updated);
        setConfirmDialog(null);
      }
    });
  };

  const handleBatchDelete = () => {
    if (!canEditActivities || selectedActIds.size === 0) return;
    setConfirmDialog({
      title: `Delete ${selectedActIds.size} Selected Activities`,
      message: `Are you sure you want to delete ${selectedActIds.size} activities in bulk?`,
      onConfirm: () => {
        const updated = activities.filter(a => !selectedActIds.has(a.id));
        saveToCloud(updated);
        setSelectedActIds(new Set());
        setBatchMode(false);
        setConfirmDialog(null);
      }
    });
  };

  const handleCopyTextToClipboard = (text, type) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(type);
      setTimeout(() => setCopyFeedback(''), 2500);
    });
  };

  const handleTriggerPrint = () => {
    window.print();
  };

  const handleMouseDown = (e, act, isResize = false) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (popoverLeaveTimerRef.current) clearTimeout(popoverLeaveTimerRef.current);
    setHoverPopover(null);

    if (!canEditActivities || batchMode) return;
    e.stopPropagation();

    dragSnapshotRef.current = {
      activities: [...activitiesRef.current],
      tags: [...tagsRef.current],
      stemUnits: [...stemUnitsRef.current],
      savedVenues: [...savedVenuesRef.current]
    };

    const columnEl = e.currentTarget.closest('[data-day-column="true"]');
    let grabOffsetMins = 0;

    if (columnEl && !isResize) {
      const rect = columnEl.getBoundingClientRect();
      const offsetY = e.clientY - rect.top;
      const pointerMins = currentStartMins + (offsetY / rect.height) * totalGridMins;
      const actStartMins = timeToMins(act.startTime);
      grabOffsetMins = pointerMins - actStartMins;
    }

    setDraggingAct({
      actId: act.id,
      initialStartMins: timeToMins(act.startTime),
      initialEndMins: timeToMins(act.endTime),
      isResize,
      grabOffsetMins: Math.max(0, grabOffsetMins)
    });
  };

  const filteredActivities = useMemo(() => {
    return activities.filter(act => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery ||
        act.title.toLowerCase().includes(query) ||
        (act.venue && act.venue.toLowerCase().includes(query)) ||
        (act.description && act.description.toLowerCase().includes(query)) ||
        (act.pax && String(act.pax).toLowerCase().includes(query)) ||
        (act.stemUnits && act.stemUnits.some(u => u.toLowerCase().includes(query)));

      const matchesTag = selectedTagFilters.length === 0 ||
        (act.tags && act.tags.some(t => selectedTagFilters.includes(t)));

      const matchesStem = selectedStemFilters.length === 0 ||
        (act.stemUnits && act.stemUnits.some(u => selectedStemFilters.includes(u)));

      return matchesSearch && matchesTag && matchesStem;
    });
  }, [activities, searchQuery, selectedTagFilters, selectedStemFilters]);

  // Mobile-only sorting: arranged in desktop lane order (Grade 7 earliest-to-latest, then Grade 8, Grade 9, etc.)
  const mobileDayActivities = useMemo(() => {
    return filteredActivities
      .filter(a => a.date === mobileSelectedDay)
      .sort((a, b) => {
        const rankA = getActivityLaneRank(a);
        const rankB = getActivityLaneRank(b);

        if (rankA.priority !== rankB.priority) {
          return rankA.priority - rankB.priority;
        }
        if (rankA.priority === 9999 && rankA.customLabel !== rankB.customLabel) {
          return rankA.customLabel.localeCompare(rankB.customLabel);
        }

        const startDiff = timeToMins(a.startTime) - timeToMins(b.startTime);
        if (startDiff !== 0) return startDiff;

        return timeToMins(a.endTime) - timeToMins(b.endTime);
      });
  }, [filteredActivities, mobileSelectedDay]);

  const activeMobileDayObj = useMemo(() => {
    return EVENT_DATES.find(d => d.id === mobileSelectedDay) || EVENT_DATES[0];
  }, [mobileSelectedDay]);

  const conflictMap = useMemo(() => {
    return detectConflicts(activities);
  }, [activities]);

  const conflictSummary = useMemo(() => {
    let tagConflicts = 0;
    let venueConflicts = 0;
    conflictMap.forEach(v => {
      if (v.tagConflict) tagConflicts++;
      if (v.venueConflict) venueConflicts++;
    });
    return { tagConflicts, venueConflicts, total: tagConflicts + venueConflicts };
  }, [conflictMap]);

  const sortedSavedVenues = useMemo(() => {
    return [...savedVenues].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
  }, [savedVenues]);

  const filteredDropdownVenues = useMemo(() => {
    const q = venueInputText.trim().toLowerCase();
    if (!q) return sortedSavedVenues;
    return sortedSavedVenues.filter(v => v.toLowerCase().includes(q));
  }, [sortedSavedVenues, venueInputText]);

  const hourTicks = useMemo(() => {
    const ticks = [];
    const startHour = Math.floor(currentStartMins / 60);
    const endHour = Math.ceil(currentEndMins / 60);
    for (let h = startHour; h <= endHour; h++) {
      const mins = h * 60;
      if (mins >= currentStartMins && mins <= currentEndMins) {
        ticks.push(mins);
      }
    }
    return ticks;
  }, [currentStartMins, currentEndMins]);

  const activeExpandedDayObj = useMemo(() => {
    return EVENT_DATES.find(d => d.id === expandedDay);
  }, [expandedDay]);

  const totalActiveFilterCount = selectedTagFilters.length + selectedStemFilters.length;

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-200 ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'}`}>

      {/* Global CSS for Landscape Printing */}
      <style>{`
        @media print {
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          header, footer, .no-print, button, input, select {
            display: none !important;
          }
          .print-header-banner {
            display: block !important;
          }
          .overflow-x-auto, .overflow-y-auto, .overflow-auto, .max-h-\\[75vh\\] {
            overflow: visible !important;
            max-height: none !important;
          }
          .min-w-\\[1000px\\] {
            min-width: 100% !important;
            width: 100% !important;
          }
          .relative.h-\\[500px\\] {
            height: 820px !important;
          }
          .relative.h-\\[1000px\\] {
            height: 880px !important;
          }
          .print-modal-container {
            position: relative !important;
            inset: auto !important;
            width: 100% !important;
            height: auto !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: landscape;
            margin: 8mm;
          }
        }
      `}</style>

      {/* =====================================================================
          MOBILE VIEW-ONLY INTERFACE (Rendered ONLY when isMobileReadOnly === true)
         ===================================================================== */}
      {isMobileReadOnly ? (
        <div className="flex flex-col min-h-screen">
          {/* Sticky Compact Mobile Header */}
          <header className={`sticky top-0 z-30 border-b backdrop-blur-md px-3.5 py-2.5 shadow-xs no-print ${darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="bg-gradient-to-tr from-blue-600 to-indigo-600 p-1.5 rounded-lg text-white flex-shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <h1 className="text-sm font-bold tracking-tight truncate">
                      YMSAT 2027 Schedule
                    </h1>
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        syncStatus === 'synced' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                      }`}
                      title={syncStatus === 'synced' ? 'Live Cloud Sync Active' : 'Local Cache'}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Live View • Tap any event for details
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5 flex-shrink-0">
                <button
                  onClick={() => setIsQuickStartOpen(true)}
                  className={`p-2 rounded-lg border ${darkMode ? 'border-slate-700 bg-slate-800 text-amber-400' : 'border-slate-200 bg-slate-50 text-blue-600'}`}
                  title="Mobile User Guide"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsShareModalOpen(true)}
                  className={`p-2 rounded-lg border ${darkMode ? 'border-slate-700 bg-slate-800 text-indigo-400' : 'border-slate-200 bg-slate-50 text-indigo-600'}`}
                  title="Share Link"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className={`p-2 rounded-lg border ${darkMode ? 'border-slate-700 bg-slate-800 text-yellow-400' : 'border-slate-200 bg-slate-50 text-slate-600'}`}
                  title="Toggle Theme"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Search + Filter + Agenda/Timeline Switcher */}
            <div className="mt-2.5 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search events, venues, units..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-8 pr-7 py-1.5 text-base rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                onClick={() => setMobileFilterOpen(prev => !prev)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center space-x-1 flex-shrink-0 ${
                  totalActiveFilterCount > 0 || mobileFilterOpen
                    ? 'bg-blue-600 text-white border-blue-600'
                    : darkMode ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filter</span>
                {totalActiveFilterCount > 0 && (
                  <span className="bg-white text-blue-600 text-[10px] px-1.5 rounded-full font-extrabold">
                    {totalActiveFilterCount}
                  </span>
                )}
              </button>

              <div className={`flex rounded-lg border p-0.5 flex-shrink-0 ${darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'}`}>
                <button
                  onClick={() => setMobileViewMode('agenda')}
                  className={`p-1.5 rounded-md ${mobileViewMode === 'agenda' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}
                  title="Agenda List View"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setMobileViewMode('timeline')}
                  className={`p-1.5 rounded-md ${mobileViewMode === 'timeline' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}
                  title="Single-Day Timeline View"
                >
                  <Columns className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Collapsible Search & Filter Drawer */}
            {mobileFilterOpen && (
              <div className={`mt-2.5 p-3 rounded-xl border space-y-3 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Filter Schedule</span>
                  {totalActiveFilterCount > 0 && (
                    <button
                      onClick={() => { setSelectedTagFilters([]); setSelectedStemFilters([]); }}
                      className="text-xs font-semibold text-blue-500"
                    >
                      Clear All ({totalActiveFilterCount})
                    </button>
                  )}
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
                    STEM Units In-Charge
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {stemUnits.map(unit => {
                      const isSelected = selectedStemFilters.includes(unit);
                      return (
                        <button
                          key={unit}
                          onClick={() =>
                            setSelectedStemFilters(prev =>
                              isSelected ? prev.filter(u => u !== unit) : [...prev, unit]
                            )
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase border ${
                            isSelected
                              ? 'bg-slate-900 text-amber-300 border-slate-900 dark:bg-amber-400 dark:text-slate-950'
                              : darkMode ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {unit}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Grade / Event Tags
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {tags.map(tag => {
                      const isSelected = selectedTagFilters.includes(tag.name);
                      return (
                        <button
                          key={tag.id}
                          onClick={() =>
                            setSelectedTagFilters(prev =>
                              isSelected ? prev.filter(t => t !== tag.name) : [...prev, tag.name]
                            )
                          }
                          style={{ backgroundColor: isSelected ? tag.color : 'transparent', borderColor: tag.color }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center space-x-1 ${
                            isSelected ? 'text-slate-900' : darkMode ? 'text-slate-300' : 'text-slate-700'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                          <span>{tag.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Horizontal Swipeable Day Selector Pills */}
            <div className="mt-2.5 -mx-3.5 px-3.5 overflow-x-auto flex items-center space-x-2 pb-1">
              {EVENT_DATES.map(d => {
                const count = filteredActivities.filter(a => a.date === d.id).length;
                const isSelected = mobileSelectedDay === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => setMobileSelectedDay(d.id)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-xl border text-left flex items-center space-x-2 ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : darkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-semibold uppercase opacity-80 leading-none">
                        {d.dayName.slice(0, 3)}
                      </div>
                      <div className="text-xs font-bold mt-0.5 leading-tight">
                        {d.label.replace(', 2027', '')}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : count > 0
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-slate-200/70 text-slate-400 dark:bg-slate-800'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Active Day Subheader */}
          <div className="px-3.5 pt-3 pb-1 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">{activeMobileDayObj.label}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeMobileDayObj.dayName} • {mobileDayActivities.length} {mobileDayActivities.length === 1 ? 'activity' : 'activities'}
              </p>
            </div>
            <div className="flex items-center space-x-1">
              <button
                onClick={() => {
                  const idx = EVENT_DATES.findIndex(d => d.id === mobileSelectedDay);
                  if (idx > 0) setMobileSelectedDay(EVENT_DATES[idx - 1].id);
                }}
                disabled={EVENT_DATES.findIndex(d => d.id === mobileSelectedDay) === 0}
                className={`p-2 rounded-lg border disabled:opacity-30 ${darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const idx = EVENT_DATES.findIndex(d => d.id === mobileSelectedDay);
                  if (idx < EVENT_DATES.length - 1) setMobileSelectedDay(EVENT_DATES[idx + 1].id);
                }}
                disabled={EVENT_DATES.findIndex(d => d.id === mobileSelectedDay) === EVENT_DATES.length - 1}
                className={`p-2 rounded-lg border disabled:opacity-30 ${darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Schedule Body */}
          <main className="flex-1 px-3.5 py-2 pb-10">
            {mobileDayActivities.length === 0 ? (
              <div className={`mt-6 p-8 rounded-2xl border text-center space-y-2 ${darkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                <Calendar className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
                <div className="text-sm font-bold">No activities scheduled</div>
                <p className="text-xs text-slate-500">Try clearing filters or selecting another date.</p>
              </div>
            ) : mobileViewMode === 'agenda' ? (
              <div className="space-y-3">
                {mobileDayActivities.map(act => {
                  const multiBg = getMultiTagBackground(act.tags, tags);
                  return (
                    <div
                      key={act.id}
                      onClick={() => setMobileSelectedActivity(act)}
                      className={`rounded-2xl border shadow-sm overflow-hidden active:scale-[0.99] transition cursor-pointer ${
                        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div style={{ background: multiBg }} className="h-2 w-full" />
                      <div className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="inline-flex items-center space-x-1.5 text-xs font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-lg">
                            <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{format12H(act.startTime)} – {format12H(act.endTime)}</span>
                          </div>
                          {act.stemUnits?.length > 0 && (
                            <span className="bg-slate-900 text-amber-300 font-black text-[10px] uppercase tracking-wider px-2 py-1 rounded-md">
                              {act.stemUnits.join(' • ')}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold leading-snug">{act.title}</h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          {act.venue && (
                            <div className="flex items-center space-x-1 text-rose-600 dark:text-rose-400 font-semibold">
                              <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{act.venue}</span>
                            </div>
                          )}
                          {act.pax && (
                            <div className="flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                              <Users className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{act.pax} Pax</span>
                            </div>
                          )}
                        </div>

                        {act.tags?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {act.tags.map(tName => {
                              const tagObj = tags.find(t => t.name === tName);
                              return (
                                <span
                                  key={tName}
                                  style={{ backgroundColor: tagObj ? tagObj.color : '#cbd5e1' }}
                                  className="text-slate-900 text-[11px] px-2 py-0.5 rounded-md font-bold border border-black/10"
                                >
                                  {tName}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* 100%-Width Single-Day Timeline View */
              <div className={`rounded-2xl border overflow-hidden ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="relative grid grid-cols-[58px_1fr] h-[720px] select-none w-full">
                  <div className={`border-r-[6px] border-slate-200 dark:border-slate-800 relative font-mono text-[10px] text-slate-400 ${darkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
                    {hourTicks.map(mins => {
                      const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                      return (
                        <div key={mins} style={{ top: `${topPercent}%` }} className="absolute left-0 right-0 -translate-y-1/2 text-center font-medium">
                          {format12H(minsToTime(mins)).replace(':00 ', '')}
                        </div>
                      );
                    })}
                  </div>

                  <div className="relative h-full w-full">
                    {hourTicks.map(mins => {
                      const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                      return (
                        <div key={mins} style={{ top: `${topPercent}%` }} className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-800/70 pointer-events-none" />
                      );
                    })}

                    {computeOverlappingDayLayouts(mobileDayActivities, tags, true).map(act => {
                      const startMins = timeToMins(act.startTime);
                      const endMins = timeToMins(act.endTime);
                      if (endMins <= currentStartMins || startMins >= currentEndMins) return null;

                      const topPercent = Math.max(0, ((startMins - currentStartMins) / totalGridMins) * 100);
                      const heightPercent = ((Math.min(endMins, currentEndMins) - Math.max(startMins, currentStartMins)) / totalGridMins) * 100;
                      const renderedHeightPx = (heightPercent / 100) * 720;
                      const isUltraShortCard = renderedHeightPx < 24;
                      const showMobileTimelineTime = renderedHeightPx >= 34;
                      const isGroupHovered = hoveredActId === act.id;

                      return (
                        <div
                          key={act._virtualKey || act.id}
                          onMouseEnter={() => setHoveredActId(act.id)}
                          onMouseLeave={() => setHoveredActId(null)}
                          onClick={() => setMobileSelectedActivity(act)}
                          style={{
                            top: `${topPercent}%`,
                            height: `${heightPercent}%`,
                            left: `${act.left}%`,
                            width: `${act.width}%`,
                            background: getMultiTagBackground(act.tags, tags)
                          }}
                          className={`absolute rounded-md border text-slate-900 shadow-xs overflow-hidden cursor-pointer transition-all flex flex-col justify-center ${
                            isUltraShortCard ? 'px-1 py-0' : 'p-1.5'
                          } ${
                            isGroupHovered
                              ? 'ring-2 ring-blue-500 border-blue-600 z-20 shadow-md'
                              : act._isLinkedSplit
                              ? 'border-dashed border-slate-700/75'
                              : 'border-slate-300/80'
                          }`}
                        >
                          <div className={`font-bold break-words ${isUltraShortCard ? 'line-clamp-1' : 'line-clamp-2'} ${getAdaptiveTitleSizeClass(act.title, false, act.width, renderedHeightPx)}`}>
                            {act.title}
                          </div>
                          {showMobileTimelineTime && (
                            <div className="text-[9px] font-mono opacity-85 truncate mt-0.5">{format12H(act.startTime)}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Tap-to-Open Bottom Sheet for Full Event Details */}
          {mobileSelectedActivity && (
            <div
              onClick={() => setMobileSelectedActivity(null)}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end justify-center no-print"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-lg rounded-t-3xl border-t shadow-2xl p-5 pb-8 space-y-4 max-h-[85vh] overflow-y-auto ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 mb-2" />

                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    {mobileSelectedActivity.stemUnits?.length > 0 && (
                      <span className="inline-block bg-slate-900 text-amber-300 font-black text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-md">
                        {mobileSelectedActivity.stemUnits.join(' • ')}
                      </span>
                    )}
                    <h3 className="text-lg font-bold leading-snug">{mobileSelectedActivity.title}</h3>
                  </div>
                  <button
                    onClick={() => setMobileSelectedActivity(null)}
                    className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center space-x-2.5 text-slate-600 dark:text-slate-300">
                    <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <span className="font-medium">
                      {EVENT_DATES.find(d => d.id === mobileSelectedActivity.date)?.label} ({EVENT_DATES.find(d => d.id === mobileSelectedActivity.date)?.dayName})
                    </span>
                  </div>
                  <div className="flex items-center space-x-2.5 text-slate-600 dark:text-slate-300 font-mono">
                    <Clock className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <span className="font-semibold">
                      {format12H(mobileSelectedActivity.startTime)} – {format12H(mobileSelectedActivity.endTime)}
                    </span>
                  </div>
                  {mobileSelectedActivity.venue && (
                    <div className="flex items-start space-x-2.5 text-rose-600 dark:text-rose-400 font-semibold">
                      <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>{mobileSelectedActivity.venue}</span>
                    </div>
                  )}
                  {mobileSelectedActivity.pax && (
                    <div className="flex items-center space-x-2.5 text-indigo-600 dark:text-indigo-400 font-semibold">
                      <Users className="w-4 h-4 flex-shrink-0" />
                      <span>{mobileSelectedActivity.pax} Pax</span>
                    </div>
                  )}
                </div>

                {mobileSelectedActivity.description && (
                  <div className={`p-3.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${darkMode ? 'bg-slate-950 text-slate-300' : 'bg-slate-50 text-slate-600'}`}>
                    {mobileSelectedActivity.description}
                  </div>
                )}

                {mobileSelectedActivity.tags?.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Participants / Tags
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {mobileSelectedActivity.tags.map(tName => {
                        const tagObj = tags.find(t => t.name === tName);
                        return (
                          <span
                            key={tName}
                            style={{ backgroundColor: tagObj ? tagObj.color : '#cbd5e1' }}
                            className="text-slate-900 text-xs px-2.5 py-1 rounded-lg font-bold border border-black/10"
                          >
                            {tName}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setMobileSelectedActivity(null)}
                  className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md mt-2"
                >
                  Close Details
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =====================================================================
            DESKTOP VIEW, SANDBOX MIRROR VIEW & ADMIN VIEW
           ===================================================================== */
        <>
          {/* Hover Activity Details Popover Card */}
          {hoverPopover && (
            <div
              style={{ top: `${hoverPopover.y}px`, left: `${hoverPopover.x}px` }}
              onMouseEnter={handlePopoverMouseEnter}
              onMouseLeave={handlePopoverMouseLeave}
              className={`fixed z-50 w-72 p-4 rounded-xl shadow-2xl border transition-opacity duration-200 pointer-events-auto no-print max-h-96 overflow-y-auto ${
                darkMode ? 'bg-slate-900/95 border-slate-700 text-slate-100' : 'bg-white/95 border-slate-300 text-slate-800'
              }`}
            >
              {hoverPopover.act.stemUnits && hoverPopover.act.stemUnits.length > 0 && (
                <div className="w-full bg-slate-900 text-amber-300 font-black text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-md text-center mb-2.5 shadow-sm border border-amber-400/30">
                  {hoverPopover.act.stemUnits.map(u => u.toUpperCase()).join(' • ')}
                </div>
              )}

              <div className="flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400 mb-1.5">
                <div className="flex items-center space-x-1.5">
                  <Info className="w-4 h-4 flex-shrink-0" />
                  <span>Activity Overview</span>
                </div>
                {canEditActivities && (
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const actToCopy = hoverPopover.act;
                        setHoverPopover(null);
                        handleCopyActivity(actToCopy);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] px-2 py-0.5 rounded font-semibold transition flex items-center space-x-1 shadow-xs"
                      title="Copy Activity"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const actToEdit = hoverPopover.act;
                        setHoverPopover(null);
                        openEditActivityModal(actToEdit);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] px-2 py-0.5 rounded font-semibold transition flex items-center space-x-1 shadow-xs"
                      title="Edit Activity Details"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                )}
              </div>

              <h4 className="font-bold text-sm leading-snug mb-2.5 text-slate-900 dark:text-slate-100 break-words whitespace-normal">
                {hoverPopover.act.title}
              </h4>

              <div className="space-y-2 text-xs font-medium">
                <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span>
                    {EVENT_DATES.find(d => d.id === hoverPopover.act.date)?.label} ({EVENT_DATES.find(d => d.id === hoverPopover.act.date)?.dayName})
                  </span>
                </div>

                <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300 font-mono">
                  <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span>{format12H(hoverPopover.act.startTime)} – {format12H(hoverPopover.act.endTime)}</span>
                </div>

                {hoverPopover.act.venue && (
                  <div className="flex items-start space-x-2 text-rose-600 dark:text-rose-400 font-semibold break-words">
                    <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span className="break-words">{hoverPopover.act.venue}</span>
                  </div>
                )}

                {hoverPopover.act.pax && (
                  <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 font-semibold">
                    <Users className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{hoverPopover.act.pax} Pax</span>
                  </div>
                )}

                {hoverPopover.act.description && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed max-h-36 overflow-y-auto pr-1 whitespace-pre-wrap break-words select-text">
                    {hoverPopover.act.description}
                  </div>
                )}

                {hoverPopover.act.tags && hoverPopover.act.tags.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
                    {hoverPopover.act.tags.map(tName => {
                      const tagObj = tags.find(t => t.name === tName);
                      return (
                        <span
                          key={tName}
                          style={{ backgroundColor: tagObj ? tagObj.color : '#cbd5e1' }}
                          className="text-slate-900 text-[10px] px-2 py-0.5 rounded font-bold border border-slate-300/50 shadow-xs break-words"
                        >
                          {tName}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sandbox Mirror Banner (Shown whenever #sandbox=<id> is active) */}
          {isSandboxMode && (
            <div className="bg-amber-100 border-b border-amber-300 text-amber-950 font-medium px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm no-print text-xs sm:text-sm">
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 bg-amber-600 text-white font-black rounded text-[11px] uppercase tracking-wider flex items-center space-x-1">
                  <GitBranch className="w-3 h-3" />
                  <span>Sandbox Copy</span>
                </span>
                <span>
                  {sandboxNotFound ? (
                    <strong className="text-red-700">⚠️ This sandbox link was not found or has been deleted by the admin.</strong>
                  ) : (
                    <>
                      Editing <strong>{sandboxMeta?.label || 'Sandbox Mirror'}</strong> — Your changes are saved automatically to this isolated copy and <strong>do not</strong> affect the master calendar. (Tags & STEM Units are locked.)
                    </>
                  )}
                </span>
              </div>

              {/* Admin-only controls when inspecting a sandbox */}
              {isAdmin && (
                <div className="flex items-center space-x-2 ml-auto">
                  {!sandboxNotFound && (
                    <button
                      onClick={handleApplySandboxToMaster}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm"
                      title="Overwrite Master Schedule activities with this sandbox's activities"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply Sandbox to Master Schedule</span>
                    </button>
                  )}
                  <button
                    onClick={() => { window.location.hash = ''; }}
                    className="bg-white hover:bg-amber-50 border border-amber-400 text-amber-950 px-3 py-1 rounded-lg text-xs font-bold transition shadow-xs"
                  >
                    Exit to Master
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Read-Only Mode Banner */}
          {readOnlyBanner && !isSandboxMode && (
            <div className="bg-amber-500 text-slate-950 font-semibold px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-md no-print text-xs sm:text-sm">
              <div className="flex items-center space-x-2">
                <Eye className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse flex-shrink-0" />
                <span>👁️ <strong>Read-Only Live View Mode</strong> — You are viewing a live schedule. All updates made by the admin sync here automatically in real time.</span>
              </div>

              <button
                onClick={() => setIsQuickStartOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ml-auto"
                title="Open Quick Start Guide"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick Start Guide</span>
              </button>
            </div>
          )}

          {/* Navigation Header */}
          <header className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'} px-4 py-3 shadow-sm no-print`}>
            <div className="w-full flex flex-wrap items-center justify-between gap-3">

              <div className="flex items-center space-x-3">
                <div className="bg-gradient-to-tr from-blue-600 to-indigo-600 p-2 rounded-xl text-white shadow-md">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
                    YMSAT Schedule Planner
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {EVENT_DATES.find(d => d.id === startDateFilter)?.label} – {EVENT_DATES.find(d => d.id === endDateFilter)?.label} • {format12H(gridStartTime)} – {format12H(gridEndTime)}
                  </p>
                </div>

                <div className="ml-2">
                  {syncStatus === 'synced' && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                      <span className="w-2 h-2 mr-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      🟢 {isSandboxMode ? 'Sandbox Cloud Sync' : 'Live Cloud Sync Active'}
                    </span>
                  )}
                  {syncStatus === 'local' && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300">
                      <span className="w-2 h-2 mr-1.5 rounded-full bg-amber-500"></span>
                      🟡 Local Cache
                    </span>
                  )}
                  {syncStatus === 'connecting' && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
                      <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                      Syncing...
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {currentUser ? (
                  !isReadOnly && (
                    <>
                      <button
                        onClick={() => setIsAdminManualOpen(true)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center space-x-1.5 shadow-xs ${
                          darkMode
                            ? 'border-blue-700/70 bg-blue-950/60 hover:bg-blue-900/70 text-blue-300'
                            : 'border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800'
                        }`}
                        title="Open Admin Edit User Manual"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                        <span>Admin Manual</span>
                      </button>
                      <button
                        onClick={handleAdminLogout}
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-xs"
                        title="Sign Out Admin Account"
                      >
                        Admin Logout
                      </button>
                    </>
                  )
                ) : (
                  <button
                    onClick={() => setIsLoginModalOpen(true)}
                    className="bg-slate-800 hover:bg-slate-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-xs"
                    title="Admin Sign In"
                  >
                    Admin Login
                  </button>
                )}

                {canEditActivities && (
                  <>
                    <div className="flex items-center space-x-1 border-r pr-2 border-slate-200 dark:border-slate-800">
                      <button
                        onClick={handleUndo}
                        disabled={undoStack.length === 0}
                        className={`p-2 rounded-lg border transition ${
                          undoStack.length === 0
                            ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-400'
                            : darkMode ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                        title="Undo Action (Ctrl+Z)"
                      >
                        <Undo2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={handleRedo}
                        disabled={redoStack.length === 0}
                        className={`p-2 rounded-lg border transition ${
                          redoStack.length === 0
                            ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-400'
                            : darkMode ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                        title="Redo Action (Ctrl+Y / Ctrl+Shift+Z)"
                      >
                        <Redo2 className="w-4 h-4" />
                      </button>
                    </div>

                    {canEditStructure && (
                      <button
                        onClick={() => {
                          setNewSavePointLabel('');
                          setEditingSavePointId(null);
                          setIsSavePointsModalOpen(true);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center space-x-1.5 shadow-xs ${
                          darkMode
                            ? 'border-amber-700/70 bg-amber-950/50 hover:bg-amber-900/60 text-amber-300'
                            : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
                        }`}
                        title="Create and manage labeled save points (up to 20) with unlimited reverts"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                        <span>Save Points ({savePoints.length}/{MAX_SAVE_POINTS})</span>
                      </button>
                    )}

                    <button
                      onClick={() => openAddActivityModal(startDateFilter)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-sm font-medium shadow-sm transition flex items-center space-x-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Activity</span>
                    </button>
                  </>
                )}

                {isAdmin && !isReadOnly && (
                  <button
                    onClick={() => {
                      setNewSandboxLabel('');
                      setEditingSandboxId(null);
                      setIsSandboxModalOpen(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center space-x-1.5 shadow-xs ${
                      darkMode
                        ? 'border-purple-700/70 bg-purple-950/50 hover:bg-purple-900/60 text-purple-300'
                        : 'border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-800'
                    }`}
                    title="Generate and inspect editable sandbox mirror links"
                  >
                    <GitBranch className="w-3.5 h-3.5 text-purple-500" />
                    <span>Sandbox Links ({sandboxesList.length})</span>
                  </button>
                )}

                <button
                  onClick={handleTriggerPrint}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition flex items-center space-x-1.5 ${darkMode ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'}`}
                  title="Print Schedule Grid"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Schedule</span>
                </button>

                {!isSandboxMode && (
                  <button
                    onClick={() => setIsShareModalOpen(true)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition flex items-center space-x-1.5 ${darkMode ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'}`}
                    title="Generate Live Read-Only Share URL or Embed Snippet"
                  >
                    <Share2 className="w-4 h-4 text-indigo-500" />
                    <span>Share Link</span>
                  </button>
                )}

                {canEditStructure && (
                  <button
                    onClick={() => setIsSettingsOpen(true)}
                    className={`p-2 rounded-lg border transition ${darkMode ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-300 bg-white hover:bg-slate-50'}`}
                    title="Settings & JSON Backup"
                  >
                    <Layers className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className={`p-2 rounded-lg border transition ${darkMode ? 'border-slate-700 bg-slate-800 text-yellow-400' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                  title="Toggle Theme"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </header>

          {/* Print Header */}
          <div className="hidden print-header-banner p-4 border-b-2 border-slate-900 mb-4 text-slate-900">
            <h1 className="text-2xl font-bold tracking-tight">
              YMSAT 2027 Schedule Planner {isSandboxMode ? `— Sandbox: ${sandboxMeta?.label}` : ''}
            </h1>
            <p className="text-sm font-semibold text-slate-700 mt-0.5">
              Date Range: {EVENT_DATES.find(d => d.id === startDateFilter)?.label} to {EVENT_DATES.find(d => d.id === endDateFilter)?.label} ({format12H(gridStartTime)} – {format12H(gridEndTime)})
            </p>
          </div>

          {/* Main Content Area */}
          <main className={`flex-1 w-full px-4 py-4 space-y-4 ${expandedDay ? 'no-print' : ''}`}>

            {/* Toolbar Bar */}
            <div className={`p-3.5 rounded-xl border shadow-sm flex flex-wrap items-center justify-between gap-3 no-print ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-44 sm:w-56">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search activity, venue, STEM unit..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Grid Scale Sliders */}
                <div className="flex items-center space-x-3 text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
                  <div className="flex items-center space-x-1.5" title="Scale Calendar Width (100% - 500%)">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">W: {gridWidthScale}%</span>
                    <input
                      type="range"
                      min="100"
                      max="500"
                      step="10"
                      value={gridWidthScale}
                      onChange={(e) => setGridWidthScale(Number(e.target.value))}
                      className="w-16 sm:w-20 accent-blue-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center space-x-1.5" title="Scale Calendar Height (100% - 500%)">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">H: {gridHeightScale}%</span>
                    <input
                      type="range"
                      min="100"
                      max="500"
                      step="10"
                      value={gridHeightScale}
                      onChange={(e) => setGridHeightScale(Number(e.target.value))}
                      className="w-16 sm:w-20 accent-blue-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
                    />
                  </div>

                  {(gridWidthScale !== 300 || gridHeightScale !== 100) && (
                    <button
                      onClick={() => { setGridWidthScale(300); setGridHeightScale(100); }}
                      className="text-[10px] text-blue-500 hover:underline font-bold pl-1"
                      title="Reset Grid Dimensions to Default (300% W, 100% H)"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Layout Controls (Hidden in View-Only Mode) */}
                {!isReadOnly && (
                  <div className="flex items-center space-x-1.5 border-l pl-2 border-slate-200 dark:border-slate-800">
                    <button
                      onClick={() => {
                        const allDisplayedFit = displayedDates.every(d => autoFitLaneDayIds.includes(d.id));
                        if (allDisplayedFit) {
                          setAutoFitLaneDayIds(prev => prev.filter(id => !displayedDates.some(d => d.id === id)));
                        } else {
                          setAutoFitLaneDayIds(prev => Array.from(new Set([...prev, ...displayedDates.map(d => d.id)])));
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition flex items-center space-x-1 ${
                        displayedDates.every(d => autoFitLaneDayIds.includes(d.id))
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : darkMode ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      title="Collapse empty grade lanes automatically for all days based on active tags"
                    >
                      <Columns className="w-3.5 h-3.5" />
                      <span>Auto-Fit All Lanes</span>
                    </button>

                    {emptyDayIds.length > 0 && (
                      <button
                        onClick={() => {
                          const allEmptyAlreadyMinimized = emptyDayIds.every(id => minimizedDayIds.includes(id));
                          if (allEmptyAlreadyMinimized) {
                            setMinimizedDayIds(prev => prev.filter(id => !emptyDayIds.includes(id)));
                          } else {
                            setMinimizedDayIds(prev => Array.from(new Set([...prev, ...emptyDayIds])));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition flex items-center space-x-1 ${
                          emptyDayIds.every(id => minimizedDayIds.includes(id))
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : darkMode ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        title="Minimize all days with 0 scheduled activities"
                      >
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span>Empty Days ({emptyDayIds.length})</span>
                      </button>
                    )}

                    {(minimizedDayIds.length > 0 || autoFitLaneDayIds.length > 0) && (
                      <button
                        onClick={handleResetWidths}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition flex items-center space-x-1"
                        title="Reset all day column widths and grade lanes back to full size"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Widths & Lanes</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsRangeSettingsOpen(!isRangeSettingsOpen)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center space-x-1.5 transition ${
                    isRangeSettingsOpen
                      ? 'bg-blue-600 text-white border-blue-600'
                      : darkMode ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Display Range</span>
                </button>

                {/* Filter Menu */}
                <div className="relative" ref={filterMenuRef}>
                  <button
                    onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center space-x-1.5 transition ${
                      totalActiveFilterCount > 0
                        ? 'bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400'
                        : darkMode
                        ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {totalActiveFilterCount > 0 && (
                      <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                        {totalActiveFilterCount}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isFilterMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isFilterMenuOpen && (
                    <div className={`absolute right-0 sm:left-0 sm:right-auto mt-2 w-64 rounded-xl border shadow-xl z-40 p-2.5 space-y-2.5 ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center justify-between px-1 py-0.5 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <span>Filter Options</span>
                        {totalActiveFilterCount > 0 && (
                          <button
                            onClick={() => {
                              setSelectedTagFilters([]);
                              setSelectedStemFilters([]);
                            }}
                            className="text-blue-500 hover:underline capitalize text-[11px] font-medium"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5 flex items-center justify-between">
                          <span>STEM Units In-Charge</span>
                          {selectedStemFilters.length > 0 && (
                            <button
                              onClick={() => setSelectedStemFilters([])}
                              className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-normal lowercase"
                            >
                              clear
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {stemUnits.map(unit => {
                            const isSelected = selectedStemFilters.includes(unit);
                            return (
                              <button
                                key={unit}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedStemFilters(selectedStemFilters.filter(u => u !== unit));
                                  } else {
                                    setSelectedStemFilters([...selectedStemFilters, unit]);
                                  }
                                }}
                                className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase border transition ${
                                  isSelected
                                    ? 'bg-slate-900 text-amber-300 border-slate-900 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                                    : darkMode
                                    ? 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                                    : 'bg-slate-100 border-slate-300 text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {isSelected && <Check className="w-2.5 h-2.5 inline mr-0.5" />}
                                {unit}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="border-t border-slate-200 dark:border-slate-800 pt-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center justify-between">
                          <span>Grade / Event Tags</span>
                          {selectedTagFilters.length > 0 && (
                            <button
                              onClick={() => setSelectedTagFilters([])}
                              className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-normal lowercase"
                            >
                              clear
                            </button>
                          )}
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-1 py-1">
                          {tags.map(tag => {
                            const isSelected = selectedTagFilters.includes(tag.name);
                            return (
                              <button
                                key={tag.id}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedTagFilters(selectedTagFilters.filter(t => t !== tag.name));
                                  } else {
                                    setSelectedTagFilters([...selectedTagFilters, tag.name]);
                                  }
                                }}
                                className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-xs font-medium transition ${
                                  isSelected
                                    ? darkMode ? 'bg-slate-800 text-white font-semibold' : 'bg-slate-100 text-slate-900 font-semibold'
                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <div className="flex items-center space-x-2 truncate">
                                  <span style={{ backgroundColor: tag.color }} className="w-3 h-3 rounded-full border border-slate-400/40 flex-shrink-0" />
                                  <span className="truncate">{tag.name}</span>
                                </div>
                                {isSelected && <Check className="w-3 h-3 text-blue-500 flex-shrink-0 ml-1" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {canEditStructure && (
                        <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800">
                          <button
                            onClick={() => {
                              setIsFilterMenuOpen(false);
                              startCreateTag();
                              setIsTagModalOpen(true);
                            }}
                            className="w-full flex items-center justify-center space-x-1 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                          >
                            <Tag className="w-3 h-3" />
                            <span>Manage Tags & Units</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {canEditStructure && (
                  <button
                    onClick={() => {
                      startCreateTag();
                      setIsTagModalOpen(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center space-x-1 transition ${darkMode ? 'border-indigo-800 bg-indigo-950/60 text-indigo-300 hover:bg-indigo-900/80' : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
                    title="Manage Tags & STEM Unit Order"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Manage Tags & Units</span>
                  </button>
                )}
              </div>

              {canEditActivities && (
                <div className="flex items-center space-x-2 border-l pl-3 border-slate-300 dark:border-slate-700">
                  <button
                    onClick={() => {
                      setBatchMode(!batchMode);
                      setSelectedActIds(new Set());
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center space-x-1.5 ${batchMode ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : darkMode ? 'border-slate-700 bg-slate-800 text-slate-300' : 'border-slate-300 bg-white text-slate-700'}`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>{batchMode ? 'Exit Batch Mode' : 'Batch Select'}</span>
                  </button>

                  {batchMode && selectedActIds.size > 0 && (
                    <button
                      onClick={handleBatchDelete}
                      className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Selected ({selectedActIds.size})</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Display Range Panel */}
            {isRangeSettingsOpen && (
              <div className={`p-4 rounded-xl border shadow-sm transition-all no-print ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100/90 border-slate-300'} grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end`}>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Display Start Date</label>
                  <select
                    value={startDateFilter}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      setStartDateFilter(newStart);
                      if (newStart > endDateFilter) setEndDateFilter(newStart);
                    }}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-semibold ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'}`}
                  >
                    {EVENT_DATES.map(d => (
                      <option key={d.id} value={d.id}>{d.label} ({d.dayName})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Display End Date</label>
                  <select
                    value={endDateFilter}
                    onChange={(e) => {
                      const newEnd = e.target.value;
                      if (newEnd >= startDateFilter) setEndDateFilter(newEnd);
                    }}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-semibold ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'}`}
                  >
                    {EVENT_DATES.filter(d => d.id >= startDateFilter).map(d => (
                      <option key={d.id} value={d.id}>{d.label} ({d.dayName})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Grid Start Time</label>
                  <input
                    type="time"
                    step="1800"
                    value={gridStartTime}
                    onChange={(e) => setGridStartTime(e.target.value)}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-mono font-semibold ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Grid End Time</label>
                  <input
                    type="time"
                    step="1800"
                    value={gridEndTime}
                    onChange={(e) => setGridEndTime(e.target.value)}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-mono font-semibold ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'}`}
                  />
                </div>
              </div>
            )}

            {/* Conflict Warning Banner */}
            {conflictSummary.total > 0 && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between text-xs text-rose-700 dark:text-rose-300 gap-2 no-print">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                  <span>
                    <strong>Scheduling Conflicts Detected:</strong> {conflictSummary.tagConflicts > 0 && `${conflictSummary.tagConflicts} Tag Overlap(s)`} {conflictSummary.venueConflicts > 0 && `${conflictSummary.venueConflicts} Venue Double-Booking(s)`}.
                  </span>
                </div>
                <span className="font-mono text-[10px] bg-rose-200 dark:bg-rose-900/50 px-2 py-0.5 rounded">
                  ⚠️ Conflict Rules Enforced
                </span>
              </div>
            )}

            {/* Main Grid Viewport */}
            <div className={`rounded-xl border shadow-sm overflow-auto max-h-[75vh] ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div
                style={{
                  width: `${gridWidthScale}%`,
                  minWidth: `${(gridWidthScale / 100) * 1000}px`
                }}
                className="transition-all duration-150"
              >
                {/* Header Row */}
                <div
                  style={{ display: 'grid', gridTemplateColumns: gridColumnsTemplate }}
                  className={`sticky top-0 z-20 border-b text-center text-xs font-semibold ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'}`}
                >
                  <div className={`p-3 flex items-center justify-center border-r-[6px] border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-400 sticky left-0 top-0 z-30 ${darkMode ? 'bg-slate-900' : 'bg-white'}`}>
                    Time
                  </div>
                  {displayedDates.map((d) => {
                    const dayActCount = filteredActivities.filter(a => a.date === d.id).length;
                    const isMinimized = minimizedDayIds.includes(d.id);
                    const isFitLanes = autoFitLaneDayIds.includes(d.id);

                    if (isMinimized) {
                      return (
                        <div key={d.id} className="p-2 border-r-[6px] border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between bg-slate-200/50 dark:bg-slate-950/80">
                          <div className="font-bold text-slate-700 dark:text-slate-300 text-[10px] truncate w-full text-center" title={`${d.label} (${d.dayName})`}>
                            {d.label.split(',')[0]}
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono my-1">
                            ({dayActCount})
                          </div>
                          {!isReadOnly && (
                            <button
                              onClick={() => toggleMinimizeDay(d.id)}
                              className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 p-0.5 rounded hover:bg-indigo-100 dark:hover:bg-slate-800 transition"
                              title="Restore Day Column Width"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={d.id} className="p-2.5 border-r-[6px] border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between group">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">{d.label}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{d.dayName}</div>
                        </div>
                        <div className="mt-1 flex items-center justify-between w-full px-1 no-print">
                          <span className="text-[10px] bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-full text-slate-600 dark:text-slate-400 font-mono">
                            {dayActCount} {dayActCount === 1 ? 'act' : 'acts'}
                          </span>
                          <div className="flex items-center space-x-1">
                            {!isReadOnly && (
                              <>
                                <button
                                  onClick={() => toggleAutoFitDayLanes(d.id)}
                                  className={`px-1 py-0.5 rounded transition flex items-center space-x-0.5 text-[9px] font-semibold ${
                                    isFitLanes
                                      ? 'bg-indigo-600 text-white font-bold'
                                      : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-200 dark:hover:bg-slate-800'
                                  }`}
                                  title={isFitLanes ? "Restore all grade lanes for this day" : "Minimize empty grade lanes on this day"}
                                >
                                  <Columns className="w-2.5 h-2.5" />
                                  <span>{isFitLanes ? 'Fitted' : 'Fit'}</span>
                                </button>

                                <button
                                  onClick={() => toggleMinimizeDay(d.id)}
                                  className="text-slate-400 hover:text-indigo-600 px-1 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 transition flex items-center space-x-0.5 text-[9px] font-semibold"
                                  title="Minimize Day Column Width"
                                >
                                  <Minimize2 className="w-2.5 h-2.5" />
                                  <span>Min</span>
                                </button>
                              </>
                            )}

                            <button
                              onClick={() => setExpandedDay(d.id)}
                              className="text-blue-500 hover:text-blue-600 px-1 py-0.5 rounded hover:bg-blue-50 dark:hover:bg-slate-800 transition flex items-center space-x-0.5 text-[9px] font-semibold"
                              title="Expand Full-Screen Single Day View"
                            >
                              <Maximize2 className="w-2.5 h-2.5" />
                              <span>Full</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Time Grid Layout Body */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: gridColumnsTemplate,
                    height: `${Math.round(500 * (gridHeightScale / 100))}px`
                  }}
                  className="relative select-none transition-all duration-150"
                >

                  {/* Time Column */}
                  <div className={`border-r-[6px] border-slate-200 dark:border-slate-800 relative font-mono text-[11px] text-slate-400 sticky left-0 z-10 ${darkMode ? 'bg-slate-900' : 'bg-white'}`}>
                    {hourTicks.map((mins) => {
                      const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                      return (
                        <div
                          key={mins}
                          style={{ top: `${topPercent}%` }}
                          className="absolute left-0 right-0 -translate-y-1/2 text-center pr-2 font-medium"
                        >
                          {format12H(minsToTime(mins))}
                        </div>
                      );
                    })}
                  </div>

                  {/* Event Columns */}
                  {displayedDates.map((d) => {
                    const dayActivities = filteredActivities.filter(a => a.date === d.id);
                    const isAutoFitLanes = autoFitLaneDayIds.includes(d.id);
                    const layoutedActivities = computeOverlappingDayLayouts(dayActivities, tags, isAutoFitLanes);
                    const gridContainerHeightPx = Math.round(500 * (gridHeightScale / 100));

                    return (
                      <div
                        key={d.id}
                        data-day-column="true"
                        data-day-id={d.id}
                        className={`relative border-r-[6px] border-slate-200 dark:border-slate-800 h-full group/col ${
                          minimizedDayIds.includes(d.id) ? 'bg-slate-100/50 dark:bg-slate-950/40' : ''
                        }`}
                      >
                        {/* Hourly Grid Lines */}
                        {hourTicks.map((mins) => {
                          const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                          return (
                            <div
                              key={mins}
                              style={{ top: `${topPercent}%` }}
                              className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-800/60 pointer-events-none"
                            />
                          );
                        })}

                        {/* Quick Add Hover Trigger */}
                        {canEditActivities && !batchMode && !draggingAct && (
                          <div
                            onClick={() => openAddActivityModal(d.id, gridStartTime)}
                            className="absolute inset-0 bg-blue-500/0 hover:bg-blue-500/5 transition cursor-pointer flex items-center justify-center opacity-0 hover:opacity-100 no-print"
                          >
                            <span className="bg-blue-600 text-white text-[11px] px-2 py-1 rounded shadow font-medium flex items-center space-x-1">
                              <Plus className="w-3 h-3" />
                              <span>Add to {d.label}</span>
                            </span>
                          </div>
                        )}

                        {/* Main Calendar Activity Event Cards */}
                        {layoutedActivities.map((act) => {
                          const startMins = timeToMins(act.startTime);
                          const endMins = timeToMins(act.endTime);

                          if (endMins <= currentStartMins || startMins >= currentEndMins) return null;

                          const durationMins = endMins - startMins;
                          const topPercent = Math.max(0, ((startMins - currentStartMins) / totalGridMins) * 100);
                          const heightPercent = ((Math.min(endMins, currentEndMins) - Math.max(startMins, currentStartMins)) / totalGridMins) * 100;
                          const renderedHeightPx = (heightPercent / 100) * gridContainerHeightPx;

                          // Priority display flags based on actual pixel height so Title always takes precedence
                          const isUltraCompactCard = renderedHeightPx < 24;
                          const showCardTime = renderedHeightPx >= 36;
                          const showCardVenue = renderedHeightPx >= 52;
                          const showCardPax = renderedHeightPx >= 68;
                          const showCardStemBanner = renderedHeightPx >= 72;
                          const showCardTagsOrConflict = renderedHeightPx >= 84;
                          const showCardDescription = durationMins > 90 && renderedHeightPx >= 115;

                          const conflicts = conflictMap.get(act.id) || { tagConflict: false, venueConflict: false };
                          const isTagConf = conflicts.tagConflict;
                          const isVenueConf = conflicts.venueConflict;
                          const isSelected = selectedActIds.has(act.id);
                          const isBeingDragged = draggingAct?.actId === act.id;
                          const isGroupHovered = hoveredActId === act.id;

                          let cardStyle = {};
                          let cardClasses = `absolute rounded-md shadow-sm border transition-all text-xs overflow-hidden max-h-full flex flex-col ${
                            isUltraCompactCard ? 'px-1 py-0 justify-center' : renderedHeightPx < 44 ? 'px-1.5 py-0.5 justify-center' : 'p-1.5 justify-between'
                          } group/card select-none break-words whitespace-normal `;

                          if (canEditActivities && !batchMode) {
                            cardClasses += "cursor-grab active:cursor-grabbing ";
                          }

                          if (isBeingDragged) {
                            cardClasses += "z-30 opacity-90 ring-2 ring-blue-500 shadow-xl scale-[1.02] ";
                          } else if (isGroupHovered) {
                            cardClasses += "z-20 ring-2 ring-blue-500/80 shadow-md ";
                          }

                          if (isSelected && batchMode) {
                            cardClasses += "ring-2 ring-indigo-600 z-20 ";
                          }

                          if (isTagConf && isVenueConf) {
                            cardClasses += "bg-slate-950 text-white border-2 border-blue-500 ring-2 ring-rose-500 ";
                            cardStyle = {
                              backgroundImage: 'repeating-linear-gradient(45deg, #000, #000 10px, #fff 10px, #fff 20px)',
                              color: '#000'
                            };
                          } else if (isTagConf) {
                            cardClasses += "bg-slate-950 text-white border-slate-900 font-medium ";
                          } else if (isVenueConf) {
                            cardClasses += "bg-white text-slate-950 border-[3px] border-blue-600 font-medium shadow-md ";
                          } else {
                            const multiBg = getMultiTagBackground(act.tags, tags);
                            cardStyle = { background: multiBg };
                            cardClasses += act._isLinkedSplit
                              ? "border-dashed border-slate-700/75 dark:border-slate-300/75 text-slate-900 font-medium hover:shadow-md "
                              : "border-slate-300/70 dark:border-slate-700/70 text-slate-900 font-medium hover:shadow-md ";
                          }

                          return (
                            <div
                              key={act._virtualKey || act.id}
                              style={{
                                top: `${topPercent}%`,
                                height: `${heightPercent}%`,
                                left: `${act.left}%`,
                                width: `${act.width}%`,
                                ...cardStyle
                              }}
                              onMouseEnter={(e) => handleActivityMouseEnter(e, act)}
                              onMouseLeave={handleActivityMouseLeave}
                              onMouseDown={(e) => handleMouseDown(e, act, false)}
                              onClick={(e) => {
                                if (batchMode) {
                                  e.stopPropagation();
                                  const newSet = new Set(selectedActIds);
                                  if (newSet.has(act.id)) newSet.delete(act.id);
                                  else newSet.add(act.id);
                                  setSelectedActIds(newSet);
                                }
                              }}
                              className={cardClasses}
                            >
                              <div className={`flex flex-col ${isUltraCompactCard ? '' : 'flex-1'} min-h-0 overflow-hidden w-full`}>
                                {showCardStemBanner && act.stemUnits && act.stemUnits.length > 0 && (
                                  <div className="w-full bg-slate-900/90 text-amber-300 font-black text-[9px] px-1 py-0.5 uppercase tracking-wider text-center truncate border-b border-amber-400/30 rounded-t-sm mb-1 shadow-xs flex-shrink-0">
                                    {act.stemUnits.map(u => u.toUpperCase()).join(' • ')}
                                  </div>
                                )}

                                <div className="flex items-start justify-between gap-1 flex-shrink-0">
                                  <div className={`font-bold break-words ${isUltraCompactCard ? 'line-clamp-1' : 'line-clamp-2'} ${getAdaptiveTitleSizeClass(act.title, false, act.width, renderedHeightPx)}`}>
                                    {act.title}
                                  </div>

                                  {batchMode && (
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => { }}
                                      className="rounded border-slate-400 text-blue-600 focus:ring-0 no-print flex-shrink-0"
                                    />
                                  )}
                                </div>

                                {showCardTime && (
                                  <div className="text-[10px] opacity-90 flex items-center space-x-1 mt-0.5 font-mono truncate flex-shrink-0">
                                    <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                    <span className="truncate">{format12H(act.startTime)} - {format12H(act.endTime)}</span>
                                  </div>
                                )}

                                {showCardVenue && act.venue && (
                                  <div className="text-[10px] font-semibold flex items-center space-x-1 mt-0.5 truncate flex-shrink-0">
                                    <MapPin className="w-2.5 h-2.5 flex-shrink-0 text-rose-600" />
                                    <span className="truncate">{act.venue}</span>
                                  </div>
                                )}

                                {showCardPax && act.pax && (
                                  <div className="text-[10px] font-semibold flex items-center space-x-1 mt-0.5 truncate text-indigo-900 dark:text-indigo-200 flex-shrink-0">
                                    <Users className="w-2.5 h-2.5 flex-shrink-0 text-indigo-600" />
                                    <span>{act.pax} Pax</span>
                                  </div>
                                )}

                                {showCardDescription && act.description && (
                                  <div
                                    onMouseDown={(e) => e.stopPropagation()}
                                    className="text-[10px] leading-snug mt-1 opacity-90 flex-1 min-h-0 overflow-y-auto pr-0.5 whitespace-pre-wrap break-words select-text cursor-text border-t border-black/10 pt-1"
                                  >
                                    {act.description}
                                  </div>
                                )}
                              </div>

                              {showCardTagsOrConflict && (
                                <div className="w-full mt-1 overflow-hidden flex-shrink-0">
                                  {isTagConf && (
                                    <div className="bg-red-600 text-white font-bold text-[9px] px-1 py-0.5 rounded mt-1 inline-flex items-center space-x-0.5">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      <span>⚠️ TAG CONFLICT</span>
                                    </div>
                                  )}

                                  {isVenueConf && (
                                    <div className="bg-blue-600 text-white font-bold text-[9px] px-1 py-0.5 rounded mt-1 inline-flex items-center space-x-0.5">
                                      <MapPin className="w-2.5 h-2.5" />
                                      <span>⚠️ VENUE CONFLICT</span>
                                    </div>
                                  )}

                                  {!isTagConf && !isVenueConf && act.tags && act.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-0.5 mt-1 overflow-hidden">
                                      {act.tags.map(t => (
                                        <span key={t} className="bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 text-[9px] px-1 py-0.2 rounded font-semibold border border-slate-300 dark:border-slate-700 truncate">
                                          {t}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {canEditActivities && !batchMode && (
                                <div className="absolute top-0.5 right-0.5 opacity-0 group-hover/card:opacity-100 flex items-center space-x-0.5 bg-slate-900/80 text-white rounded p-0.5 transition no-print z-20">
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleCopyActivity(act); }}
                                    className="p-0.5 hover:text-emerald-400"
                                    title="Copy Activity"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); openEditActivityModal(act); }}
                                    className="p-0.5 hover:text-blue-400"
                                    title="Edit Activity"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleDeleteActivity(act.id); }}
                                    className="p-0.5 hover:text-red-400"
                                    title="Delete Activity"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}

                              {canEditActivities && !batchMode && (
                                <div
                                  onMouseDown={(e) => handleMouseDown(e, act, true)}
                                  className="absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize hover:bg-blue-500/50 no-print"
                                  title="Drag to Resize Duration (5-min precision)"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Summary Cards (Hidden in View-Only Mode) */}
            {!isReadOnly && (
              <div className={`p-4 rounded-xl border shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4 no-print ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Scheduled Activities</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">{activities.length}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Duration</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {(activities.reduce((acc, a) => acc + (timeToMins(a.endTime) - timeToMins(a.startTime)), 0) / 60).toFixed(1)} hrs
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Conflict Status</div>
                  <div className={`text-xl font-bold mt-1 ${conflictSummary.total > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                    {conflictSummary.total > 0 ? `⚠️ ${conflictSummary.total} Issue(s)` : '✅ Clean'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium font-mono">
                    {isSandboxMode ? 'Active Mode' : 'Saved Checkpoints'}
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {isSandboxMode ? 'Isolated Sandbox' : `${savePoints.length} / ${MAX_SAVE_POINTS} Save Point(s)`}
                  </div>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {/* MODAL 1: Add/Edit Activity Modal */}
      {isActivityModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 transition-all max-h-[92vh] overflow-y-auto ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <span>{editingActivity ? 'Edit Activity' : 'Add New Activity'}</span>
              </h2>
              <button onClick={() => setIsActivityModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActivity} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Activity Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Science Quiz Bee Final Round"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border focus:ring-2 focus:ring-blue-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    STEM Unit In-Charge
                  </label>
                  {canEditStructure && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsActivityModalOpen(false);
                        setIsTagModalOpen(true);
                      }}
                      className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                    >
                      ⚙️ Reorder Units
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {stemUnits.map(unit => {
                    const isSelected = formStemUnits.includes(unit);
                    return (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setFormStemUnits(formStemUnits.filter(u => u !== unit));
                          } else {
                            setFormStemUnits([...formStemUnits, unit]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase transition border ${
                          isSelected
                            ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-sm dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                            : darkMode
                            ? 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                            : 'bg-slate-100 border-slate-300 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                        {unit}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Date</label>
                  <select
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className={`w-full px-2.5 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                  >
                    {EVENT_DATES.map(d => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Start Time</label>
                  <input
                    type="time"
                    step="300"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className={`w-full px-2.5 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">End Time</label>
                  <input
                    type="time"
                    step="300"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className={`w-full px-2.5 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Multi-Venue Input with Alphabetical Custom Dropdown & Inline Delete */}
                <div ref={venueDropdownRef} className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Venue(s) / Location
                    </label>
                    <span className="text-[10px] text-slate-400">Use comma to add multiple</span>
                  </div>

                  <div
                    onClick={() => setIsVenueDropdownOpen(true)}
                    className={`w-full min-h-[38px] px-2.5 py-1.5 text-sm rounded-lg border focus-within:ring-2 focus-within:ring-blue-500 flex flex-wrap items-center gap-1.5 cursor-text ${
                      darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />

                    {formVenues.map(v => (
                      <span
                        key={v}
                        className="inline-flex items-center gap-1 bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200 border border-rose-300 dark:border-rose-800 px-2 py-0.5 rounded-md text-xs font-semibold"
                      >
                        <span className="break-all">{v}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveVenueChip(v);
                          }}
                          className="text-rose-600 dark:text-rose-300 hover:text-rose-950 dark:hover:text-white rounded-full"
                          title={`Remove ${v}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}

                    <input
                      type="text"
                      placeholder={formVenues.length === 0 ? "e.g. AVR Room 1, Main Field" : "Add another..."}
                      value={venueInputText}
                      onFocus={() => setIsVenueDropdownOpen(true)}
                      onChange={handleVenueInputChange}
                      onKeyDown={handleVenueInputKeyDown}
                      className="flex-1 min-w-[90px] bg-transparent text-xs sm:text-sm focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsVenueDropdownOpen(prev => !prev);
                      }}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                      title="Toggle Saved Venues List"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isVenueDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {/* Alphabetical Saved Venues Dropdown Menu */}
                  {isVenueDropdownOpen && (
                    <div
                      className={`absolute left-0 right-0 mt-1 rounded-xl border shadow-xl z-50 max-h-44 overflow-y-auto py-1 ${
                        darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span>Saved Venues (A–Z)</span>
                        <span>{filteredDropdownVenues.length}</span>
                      </div>

                      {filteredDropdownVenues.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-slate-400 italic">
                          {venueInputText.trim()
                            ? `Press comma (,) or Enter to add "${venueInputText.trim()}"`
                            : 'No saved venues yet. Type a venue name to add.'}
                        </div>
                      ) : (
                        filteredDropdownVenues.map(venueOption => {
                          const isAlreadyAdded = formVenues.some(
                            v => v.toLowerCase() === venueOption.toLowerCase()
                          );
                          return (
                            <div
                              key={venueOption}
                              onClick={() => handleSelectVenueFromDropdown(venueOption)}
                              className={`px-2.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition ${
                                isAlreadyAdded
                                  ? darkMode
                                    ? 'bg-slate-800/70 text-emerald-400 font-semibold'
                                    : 'bg-emerald-50 text-emerald-700 font-semibold'
                                  : darkMode
                                  ? 'hover:bg-slate-800 text-slate-200'
                                  : 'hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center space-x-1.5 truncate pr-2">
                                {isAlreadyAdded && <Check className="w-3 h-3 text-emerald-500 flex-shrink-0" />}
                                <span className="truncate">{venueOption}</span>
                              </div>
                              {canEditStructure && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSavedVenue(e, venueOption)}
                                  className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition flex-shrink-0"
                                  title={`Delete "${venueOption}" from saved venues list`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Number of Pax (Attendees)</label>
                  <div className="relative">
                    <Users className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 50"
                      value={formPax}
                      onChange={(e) => setFormPax(e.target.value)}
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border focus:ring-2 focus:ring-blue-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Grade Level / Event Tags</label>
                  {canEditStructure && (
                    <button
                      type="button"
                      onClick={() => {
                        startCreateTag();
                        setIsTagModalOpen(true);
                      }}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center space-x-1 font-semibold"
                    >
                      <Plus className="w-3 h-3" />
                      <span>+ Add / Edit Tags</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => {
                    const isChecked = formTags.includes(tag.name);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          if (isChecked) {
                            setFormTags(formTags.filter(t => t !== tag.name));
                          } else {
                            setFormTags([...formTags, tag.name]);
                          }
                        }}
                        style={{ backgroundColor: isChecked ? tag.color : 'transparent', borderColor: tag.color }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border transition flex items-center space-x-1 ${isChecked ? 'text-slate-900 shadow-sm' : 'text-slate-500'}`}
                      >
                        {isChecked && <Check className="w-3 h-3" />}
                        <span>{tag.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Description / Notes</label>
                <textarea
                  rows="2"
                  placeholder="Additional event guidelines or equipment requirements..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border focus:ring-2 focus:ring-blue-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                {canEditActivities && editingActivity ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyActivity(editingActivity);
                      setIsActivityModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center space-x-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate Activity</span>
                  </button>
                ) : <div />}

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsActivityModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition"
                  >
                    {editingActivity ? 'Save Changes' : 'Create Activity'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Manage Tags & STEM Units Modal (Admin & Master Schedule Only) */}
      {isTagModalOpen && canEditStructure && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 transition-all max-h-[90vh] overflow-y-auto ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold flex items-center space-x-2">
                <Tag className="w-5 h-5 text-indigo-500" />
                <span>Manage Tags & STEM Unit Labels</span>
              </h2>
              <button onClick={() => setIsTagModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTag} className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/20 mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-700 dark:text-indigo-300">
                <span>{editingTagId ? 'Edit Selected Tag' : 'Create New Tag'}</span>
                {editingTagId && (
                  <button type="button" onClick={startCreateTag} className="text-slate-400 hover:text-slate-600 text-[11px] font-normal underline">
                    Cancel Editing
                  </button>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  required
                  placeholder="Tag Name (e.g. SYP (Bio), Grade 12, VIP)"
                  value={tagNameInput}
                  onChange={(e) => setTagNameInput(e.target.value)}
                  className={`flex-1 px-3 py-1.5 text-xs rounded-lg border focus:ring-2 focus:ring-indigo-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-300'}`}
                />

                <div className="flex items-center space-x-1 border rounded-lg p-1 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <input
                    type="color"
                    value={tagColorInput}
                    onChange={(e) => setTagColorInput(e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    title="Choose Custom Color"
                  />
                  <span className="text-[10px] font-mono text-slate-500 uppercase">{tagColorInput}</span>
                </div>

                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingTagId ? 'Update' : 'Add'}</span>
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Color Options (30 Presets):</label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {PASTEL_PALETTE.map(hex => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setTagColorInput(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full border border-slate-400/50 transition hover:scale-110 ${tagColorInput === hex ? 'ring-2 ring-indigo-600 scale-110' : ''}`}
                    />
                  ))}
                </div>
              </div>
            </form>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Configured Tags ({tags.length})
                </label>
                <span className="text-[10px] text-indigo-500 font-semibold flex items-center space-x-1">
                  <GripVertical className="w-3 h-3" />
                  <span>Drag handle to reorder</span>
                </span>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {tags.map((tag, index) => {
                  const assignedCount = activities.filter(a => a.tags.includes(tag.name)).length;
                  const isDragging = draggedTagIndex === index;
                  const isDragOver = dragOverTagIndex === index;

                  return (
                    <div
                      key={tag.id}
                      draggable
                      onDragStart={(e) => handleTagDragStart(e, index)}
                      onDragOver={(e) => handleTagDragOver(e, index)}
                      onDrop={(e) => handleTagDrop(e, index)}
                      onDragEnd={() => { setDraggedTagIndex(null); setDragOverTagIndex(null); }}
                      className={`p-2 rounded-xl border flex items-center justify-between transition ${
                        isDragging ? 'opacity-40 border-dashed border-indigo-500' : ''
                      } ${
                        isDragOver ? 'border-2 border-indigo-500 bg-indigo-50/20' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <GripVertical className="w-4 h-4 text-slate-400 hover:text-indigo-500 cursor-grab active:cursor-grabbing flex-shrink-0" />
                        <span style={{ backgroundColor: tag.color }} className="w-4 h-4 rounded-full border border-slate-400/40 shadow-sm flex-shrink-0" />
                        <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">{tag.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({assignedCount} {assignedCount === 1 ? 'activity' : 'activities'})</span>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => startEditTag(tag)}
                          className="p-1 rounded text-slate-500 hover:text-indigo-600 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                          title="Edit Tag Name or Color"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(tag.id, tag.name)}
                          className="p-1 rounded text-slate-500 hover:text-red-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                          title="Delete Tag"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  STEM Unit Labels Order ({stemUnits.length})
                </label>
                <span className="text-[10px] text-amber-500 font-semibold flex items-center space-x-1">
                  <GripVertical className="w-3 h-3" />
                  <span>Drag or use arrows to reorder</span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                {stemUnits.map((unit, index) => {
                  const isDragging = draggedStemIndex === index;
                  const isDragOver = dragOverStemIndex === index;

                  return (
                    <div
                      key={unit}
                      draggable
                      onDragStart={(e) => handleStemDragStart(e, index)}
                      onDragOver={(e) => handleStemDragOver(e, index)}
                      onDrop={(e) => handleStemDrop(e, index)}
                      onDragEnd={() => { setDraggedStemIndex(null); setDragOverStemIndex(null); }}
                      className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase border transition cursor-grab active:cursor-grabbing ${
                        isDragging ? 'opacity-40 border-dashed border-amber-500' : ''
                      } ${
                        isDragOver ? 'border-2 border-amber-500 bg-amber-500/10' : 'bg-slate-900 text-amber-300 border-slate-900 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                      }`}
                    >
                      <GripVertical className="w-3 h-3 opacity-60" />
                      <span>{unit}</span>

                      <div className="flex items-center space-x-0.5 ml-1 border-l border-amber-400/30 pl-1 no-print">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveStemUnit(index, index - 1)}
                          className="p-0.5 hover:bg-white/20 rounded disabled:opacity-20"
                          title="Move Left"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={index === stemUnits.length - 1}
                          onClick={() => handleMoveStemUnit(index, index + 1)}
                          className="p-0.5 hover:bg-white/20 rounded disabled:opacity-20"
                          title="Move Right"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end mt-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsTagModalOpen(false)}
                className="bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-1.5 rounded-lg text-xs font-bold shadow transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Full-Screen Single Day View Modal */}
      {expandedDay && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 print-modal-container">
          <div className={`w-full h-full max-w-none rounded-2xl border shadow-2xl flex flex-col p-4 sm:p-6 overflow-hidden ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>

            {/* Print Header */}
            <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4 text-slate-900">
              <h1 className="text-2xl font-black uppercase tracking-wide">YMSAT 2027 — Single Day View</h1>
              <div className="text-lg font-bold text-blue-700 mt-1">
                📅 {activeExpandedDayObj?.label} ({activeExpandedDayObj?.dayName})
              </div>
              <div className="text-xs text-slate-600 mt-0.5 font-mono">
                Daily Schedule Window: {format12H(gridStartTime)} to {format12H(gridEndTime)}
              </div>
            </div>

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800 gap-4 no-print">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-600 p-2 rounded-xl text-white">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold flex items-center space-x-2">
                    <span>Full Day View — {activeExpandedDayObj?.label} ({activeExpandedDayObj?.dayName})</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Showing {format12H(gridStartTime)} to {format12H(gridEndTime)} {canEditActivities ? '• Drag cards to reschedule or resize duration' : ''}
                  </p>
                </div>
              </div>

              {/* Day View Actions */}
              <div className="flex items-center space-x-2">
                {!isReadOnly && (
                  <button
                    onClick={() => toggleAutoFitDayLanes(expandedDay)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 border ${
                      autoFitLaneDayIds.includes(expandedDay)
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : darkMode ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                    title="Toggle empty grade lane minimization for this day"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{autoFitLaneDayIds.includes(expandedDay) ? 'Lanes Fitted' : 'Fit Empty Lanes'}</span>
                  </button>
                )}

                <button
                  onClick={handleTriggerPrint}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-xs"
                  title="Print This Single Day Schedule"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Day View</span>
                </button>

                <button
                  onClick={() => {
                    const idx = EVENT_DATES.findIndex(d => d.id === expandedDay);
                    if (idx > 0) setExpandedDay(EVENT_DATES[idx - 1].id);
                  }}
                  disabled={EVENT_DATES.findIndex(d => d.id === expandedDay) === 0}
                  className="p-1.5 rounded-lg border dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <select
                  value={expandedDay}
                  onChange={(e) => setExpandedDay(e.target.value)}
                  className={`px-3 py-1 text-xs rounded-lg border font-bold ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                >
                  {EVENT_DATES.map(d => (
                    <option key={d.id} value={d.id}>{d.label} ({d.dayName})</option>
                  ))}
                </select>

                <button
                  onClick={() => {
                    const idx = EVENT_DATES.findIndex(d => d.id === expandedDay);
                    if (idx < EVENT_DATES.length - 1) setExpandedDay(EVENT_DATES[idx + 1].id);
                  }}
                  disabled={EVENT_DATES.findIndex(d => d.id === expandedDay) === EVENT_DATES.length - 1}
                  className="p-1.5 rounded-lg border dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button onClick={() => setExpandedDay(null)} className="p-1.5 rounded-lg border dark:border-slate-700 hover:bg-red-500/10 hover:text-red-500 transition ml-2">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto mt-4 pr-1 relative print:overflow-visible">
              <div className="relative grid grid-cols-[80px_1fr] h-[1000px] select-none border rounded-xl overflow-hidden w-full">
                <div className="border-r border-slate-200 dark:border-slate-800 relative font-mono text-xs text-slate-400 bg-slate-50 dark:bg-slate-950">
                  {hourTicks.map((mins) => {
                    const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                    return (
                      <div key={mins} style={{ top: `${topPercent}%` }} className="absolute left-0 right-0 -translate-y-1/2 text-center font-medium pr-1">
                        {format12H(minsToTime(mins))}
                      </div>
                    );
                  })}
                </div>

                <div
                  data-day-column="true"
                  data-day-id={expandedDay}
                  className="relative h-full w-full"
                >
                  {hourTicks.map((mins) => {
                    const topPercent = ((mins - currentStartMins) / totalGridMins) * 100;
                    return (
                      <div key={mins} style={{ top: `${topPercent}%` }} className="absolute left-0 right-0 border-t border-slate-200 dark:border-slate-800/60 pointer-events-none" />
                    );
                  })}

                  {canEditActivities && !batchMode && !draggingAct && (
                    <div
                      onClick={() => openAddActivityModal(expandedDay, gridStartTime)}
                      className="absolute inset-0 bg-blue-500/0 hover:bg-blue-500/5 transition cursor-pointer flex items-center justify-center opacity-0 hover:opacity-100 no-print z-0"
                    >
                      <span className="bg-blue-600 text-white text-xs px-3 py-1.5 rounded-lg shadow-md font-medium flex items-center space-x-1.5">
                        <Plus className="w-4 h-4" />
                        <span>Add Activity to {activeExpandedDayObj?.label}</span>
                      </span>
                    </div>
                  )}

                  {computeOverlappingDayLayouts(
                    filteredActivities.filter(a => a.date === expandedDay),
                    tags,
                    autoFitLaneDayIds.includes(expandedDay)
                  ).map(act => {
                    const startMins = timeToMins(act.startTime);
                    const endMins = timeToMins(act.endTime);

                    if (endMins <= currentStartMins || startMins >= currentEndMins) return null;

                    const durationMins = endMins - startMins;
                    const topPercent = Math.max(0, ((startMins - currentStartMins) / totalGridMins) * 100);
                    const heightPercent = ((Math.min(endMins, currentEndMins) - Math.max(startMins, currentStartMins)) / totalGridMins) * 100;
                    const renderedHeightPx = (heightPercent / 100) * 1000;

                    const isUltraCompactFullDay = renderedHeightPx < 28;
                    const showFullDayTime = renderedHeightPx >= 42;
                    const showFullDayDetails = durationMins > 45 && renderedHeightPx >= 75;
                    const showFullDayDescription = durationMins > 60 && renderedHeightPx >= 120;

                    const multiBg = getMultiTagBackground(act.tags, tags);
                    const isBeingDragged = draggingAct?.actId === act.id;
                    const isGroupHovered = hoveredActId === act.id;

                    let cardClasses = `absolute rounded-lg border shadow-md text-slate-900 flex flex-col ${
                      isUltraCompactFullDay ? 'px-2 py-0.5 justify-center' : 'p-2.5 sm:p-3 justify-between'
                    } transition-all hover:shadow-lg group/daycard select-none overflow-hidden max-h-full break-words whitespace-normal `;
                    if (canEditActivities && !batchMode) {
                      cardClasses += "cursor-grab active:cursor-grabbing ";
                    }
                    if (isBeingDragged) {
                      cardClasses += "z-30 opacity-90 ring-2 ring-blue-500 shadow-2xl scale-[1.01] ";
                    } else if (isGroupHovered) {
                      cardClasses += "z-20 ring-2 ring-blue-500/80 shadow-xl ";
                    }
                    cardClasses += act._isLinkedSplit
                      ? "border-dashed border-slate-700/80 "
                      : "border-slate-300 ";

                    return (
                      <div
                        key={act._virtualKey || act.id}
                        style={{
                          top: `${topPercent}%`,
                          height: `${heightPercent}%`,
                          left: `${act.left}%`,
                          width: `${act.width}%`,
                          background: multiBg
                        }}
                        onMouseEnter={() => setHoveredActId(act.id)}
                        onMouseLeave={() => setHoveredActId(null)}
                        onMouseDown={(e) => handleMouseDown(e, act, false)}
                        className={cardClasses}
                      >
                        <div onMouseDown={(e) => e.stopPropagation()} className={`flex flex-col ${isUltraCompactFullDay ? '' : 'flex-1'} min-h-0 overflow-hidden w-full`}>
                          {act.stemUnits && act.stemUnits.length > 0 && showFullDayDetails && (
                            <div className="w-full bg-slate-900/90 text-amber-300 font-black text-[10px] px-2 py-0.5 uppercase tracking-wider text-center break-words border-b border-amber-400/30 rounded-t-md mb-1 shadow-xs flex-shrink-0">
                              {act.stemUnits.map(u => u.toUpperCase()).join(' • ')}
                            </div>
                          )}

                          <div className="flex items-start justify-between gap-1 flex-shrink-0">
                            <div className={`font-bold break-words text-slate-900 dark:text-slate-900 ${isUltraCompactFullDay ? 'line-clamp-1' : ''} ${getAdaptiveTitleSizeClass(act.title, true, act.width, renderedHeightPx)}`}>
                              {act.title}
                            </div>

                            {canEditActivities && !batchMode && (
                              <div className="opacity-0 group-hover/daycard:opacity-100 flex items-center space-x-1 bg-slate-900/80 text-white rounded p-1 transition no-print z-20 flex-shrink-0">
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleCopyActivity(act); }}
                                  className="p-0.5 hover:text-emerald-400"
                                  title="Copy Activity"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); openEditActivityModal(act); }}
                                  className="p-0.5 hover:text-blue-400"
                                  title="Edit Activity"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteActivity(act.id); }}
                                  className="p-0.5 hover:text-red-400"
                                  title="Delete Activity"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {showFullDayTime && (
                            <div className="text-[11px] sm:text-xs font-mono font-medium opacity-90 mt-0.5 flex items-center space-x-1 flex-shrink-0">
                              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
                              <span className="break-words">{format12H(act.startTime)} - {format12H(act.endTime)}</span>
                            </div>
                          )}

                          {act.venue && showFullDayDetails && (
                            <div className="text-xs font-semibold flex items-center space-x-1 mt-1 text-rose-800 break-words flex-shrink-0">
                              <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                              <span className="break-words">{act.venue}</span>
                            </div>
                          )}

                          {act.pax && showFullDayDetails && (
                            <div className="text-xs font-semibold flex items-center space-x-1 mt-1 text-indigo-900 dark:text-indigo-200 flex-shrink-0">
                              <Users className="w-3.5 h-3.5 flex-shrink-0 text-indigo-600" />
                              <span>{act.pax} Pax</span>
                            </div>
                          )}

                          {act.description && showFullDayDescription && (
                            <div
                              onMouseDown={(e) => e.stopPropagation()}
                              className="text-xs mt-1.5 opacity-90 flex-1 min-h-0 overflow-y-auto pr-1 whitespace-pre-wrap break-words select-text cursor-text border-t border-black/10 dark:border-white/10 pt-1.5"
                            >
                              {act.description}
                            </div>
                          )}
                        </div>

                        {act.tags && act.tags.length > 0 && showFullDayDetails && (
                          <div onMouseDown={(e) => e.stopPropagation()} className="w-full mt-2 flex-shrink-0">
                            <div className="flex flex-wrap gap-1">
                              {act.tags.map(t => (
                                <span key={t} className="bg-white/90 text-slate-900 text-[10px] px-2 py-0.5 rounded-md font-bold border border-slate-300 shadow-xs break-words">
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {canEditActivities && !batchMode && (
                          <div
                            onMouseDown={(e) => handleMouseDown(e, act, true)}
                            className="absolute bottom-0 left-0 right-0 h-2.5 cursor-ns-resize hover:bg-blue-600/60 rounded-b-lg no-print"
                            title="Drag to Resize Duration (5-min precision)"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Share & Embed Live Link Modal */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 transition-all ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold flex items-center space-x-2">
                <Share2 className="w-5 h-5 text-indigo-500" />
                <span>Share & Embed Live Schedule</span>
              </h2>
              <button onClick={() => setIsShareModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5 mt-4">
              <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3 flex items-start space-x-3 text-xs text-indigo-700 dark:text-indigo-300">
                <Zap className="w-5 h-5 text-indigo-500 flex-shrink-0 mt-0.5 animate-pulse" />
                <div className="space-y-0.5">
                  <span className="font-bold block">Live Real-Time Cloud Synchronization</span>
                  <p className="text-[11px] leading-relaxed opacity-90">
                    Anyone using this link or viewing the embedded schedule will automatically see updates in real time whenever you make changes. No account login required.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center space-x-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                  <span>1. Direct Web Share Link (Read-Only)</span>
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    readOnly
                    value={liveShareUrl}
                    className={`flex-1 px-3 py-2 text-xs font-mono rounded-lg border focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800'}`}
                  />
                  <button
                    onClick={() => handleCopyTextToClipboard(liveShareUrl, 'link')}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm transition flex items-center space-x-1.5 flex-shrink-0"
                  >
                    {copyFeedback === 'link' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copyFeedback === 'link' ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center space-x-1.5">
                  <Code className="w-3.5 h-3.5 text-indigo-500" />
                  <span>2. Embed Code Snippet (&lt;iframe&gt;)</span>
                </label>
                <textarea
                  rows="3"
                  readOnly
                  value={iframeEmbedCode}
                  className={`w-full p-2.5 text-xs font-mono rounded-lg border focus:outline-none resize-none ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800'}`}
                />
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-slate-400">
                    Copy and paste into Notion, WordPress, Webflow, or custom websites.
                  </span>
                  <button
                    onClick={() => handleCopyTextToClipboard(iframeEmbedCode, 'embed')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-sm transition flex items-center space-x-1.5"
                  >
                    {copyFeedback === 'embed' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copyFeedback === 'embed' ? 'Copied Code!' : 'Copy Embed Code'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end mt-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-1.5 rounded-lg text-xs font-bold shadow transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Quick Start Guide Modal (Separate Mobile-Specific vs. Desktop Read-Only Guide) */}
      {isQuickStartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 sm:p-6 transition-all ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-base sm:text-lg font-bold flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-blue-500 flex-shrink-0" />
                <span>
                  {isMobileReadOnly
                    ? 'Mobile Quick User Guide: YMSAT 2027'
                    : 'Quick Start Guide: YMSAT 2027 Read-Only Schedule'}
                </span>
              </h2>
              <button onClick={() => setIsQuickStartOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isMobileReadOnly ? (
              /* MOBILE-ONLY USER GUIDE */
              <div className="space-y-4 mt-4 text-xs sm:text-sm">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Welcome to the mobile live view! Your schedule updates automatically in real time whenever organizers make changes—no page refreshes required.
                </p>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">1. Switching Dates (Jan 20 – Jan 27)</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>Swipeable Day Pills:</strong> Swipe horizontally across the date strip at the top and tap any day (each pill displays the event count badge for that date).
                    </li>
                    <li>
                      <strong>Previous / Next Day Arrows:</strong> Tap the <strong>&lt;</strong> and <strong>&gt;</strong> buttons below the date strip to step backward or forward one day at a time.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">2. Agenda List vs. Single-Day Timeline</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>Agenda List View (<List className="w-3.5 h-3.5 inline mx-0.5 text-blue-500" />):</strong> Displays all activities for the selected day as easy-to-read cards grouped in grade/track order (Grade 7 through Grade 12, SYP, and Guests).
                    </li>
                    <li>
                      <strong>Single-Day Timeline View (<Columns className="w-3.5 h-3.5 inline mx-0.5 text-blue-500" />):</strong> Displays a visual hourly grid showing simultaneous activities side-by-side by grade lane.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">3. Searching & Filtering Activities</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>Search Bar:</strong> Type any event title, venue, or STEM unit in the search box to filter activities immediately.
                    </li>
                    <li>
                      <strong>Filter Drawer:</strong> Tap <strong>Filter</strong> next to the search bar to select specific <strong>STEM Units In-Charge</strong> or <strong>Grade / Event Tags</strong>. Tap <strong>Clear All</strong> inside the drawer to reset filters.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">4. Viewing Full Activity Details</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>Tap Any Activity Card:</strong> Tapping an event in either Agenda or Timeline view slides up a details sheet containing the full title, STEM organizing unit, exact start/end times, venue location, attendee pax, notes, and all participant tags.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">5. Sharing & Display Theme</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>Share (<Share2 className="w-3.5 h-3.5 inline mx-0.5 text-indigo-500" />):</strong> Copy the direct live view link to share with classmates, teachers, or guests.
                    </li>
                    <li>
                      <strong>Theme Toggle (<Sun className="w-3.5 h-3.5 inline mx-0.5 text-amber-500" /> / <Moon className="w-3.5 h-3.5 inline mx-0.5 text-slate-500" />):</strong> Switch between Light and Dark mode in the top-right header.
                    </li>
                  </ul>
                </div>
              </div>
            ) : (
              /* DESKTOP READ-ONLY USER GUIDE */
              <div className="space-y-5 mt-4 text-xs sm:text-sm">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Welcome! This live schedule keeps you up to date in real time. Whenever the event organizers make a change, your screen updates automatically—no page refreshes or logins required!
                </p>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">1. Quick Navigation & Controls</h3>
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b ${darkMode ? 'bg-slate-950/80 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'}`}>
                          <th className="p-2.5 font-bold">Feature</th>
                          <th className="p-2.5 font-bold">How to Use It</th>
                          <th className="p-2.5 font-bold">What It Does</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                        <tr>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">Search Bar</td>
                          <td className="p-2.5">Type in the search box at the top.</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400">Instantly finds events by title, venue, STEM unit, or keyword.</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">Filter Menu</td>
                          <td className="p-2.5">Click <strong>Filter</strong> → Check your grade, custom tags, or STEM Units.</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400">Shows only events matching selected grade tags or STEM units in-charge.</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">Grid Sliders</td>
                          <td className="p-2.5">Move the <strong>W</strong> (Width) or <strong>H</strong> (Height) sliders.</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400">Zooms in or stretches the calendar for easier viewing.</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">Single Day View</td>
                          <td className="p-2.5">Click <strong>Full</strong> on any day header.</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400">Opens a full-screen detailed view of that day's complete timeline.</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">Theme Toggle</td>
                          <td className="p-2.5">Click the <strong>Sun / Moon</strong> icon.</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400">Switches between Light and Dark display modes.</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">2. Reading Activity Cards</h3>
                  <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>1-Second Details Popover:</strong> Hold your mouse over any event card for <strong>1 second</strong> to open a detailed view showing the full description, STEM organizing unit, venue location, attendee pax, and exact start and end times.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">3. Printing Your Schedule</h3>
                  <p className="font-semibold text-xs text-slate-500 dark:text-slate-400 mb-1">Need a hard copy or a PDF save?</p>
                  <ol className="list-decimal pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                    <li>Click <strong>Print Schedule</strong> in the top navigation bar.</li>
                    <li>Your browser will automatically format a clean, landscape print view with all web buttons hidden.</li>
                    <li>Choose <strong>Save as PDF</strong> or send directly to your local printer.</li>
                  </ol>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end mt-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsQuickStartOpen(false)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition"
              >
                Got It!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5B: Admin Edit User Manual (Visible ONLY after Admin Logs In & Not in ReadOnly) */}
      {isAdminManualOpen && isAdmin && !isReadOnly && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 transition-all ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-blue-500" />
                <span>Admin Edit User Manual — YMSAT 2027</span>
              </h2>
              <button onClick={() => setIsAdminManualOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5 mt-4 text-xs sm:text-sm">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                You are signed in with <strong>Admin Edit Access</strong>. Every change you make to the Master Schedule synchronizes immediately to all live read-only viewers.
              </p>

              <div>
                <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">1. Creating, Moving & Resizing Activities</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                  <li><strong>Add Activity:</strong> Click <strong>+ Add Activity</strong> in the header, or click anywhere inside an empty space on any day column.</li>
                  <li><strong>Drag & Drop Rescheduling:</strong> Click and drag any activity block across times or between days. Times snap automatically in <strong>5-minute increments</strong>.</li>
                  <li><strong>Resize Duration:</strong> Drag the bottom edge of any activity card up or down to adjust its end time in 5-minute increments.</li>
                  <li><strong>Quick Copy / Edit / Delete:</strong> Hover over a card (or wait 1 second for the Overview Popover) to duplicate, edit, or delete it. Use <strong>Batch Select</strong> in the toolbar to delete multiple activities at once.</li>
                  <li><strong>Undo / Redo:</strong> Use the header Undo/Redo buttons or press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[11px]">Ctrl+Z</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[11px]">Ctrl+Y</kbd>.</li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">2. Venues, Grade Lanes & Conflict Alerts</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                  <li><strong>Multiple Venues:</strong> Separate multiple venues with a comma (e.g., <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">AVR 1, Gymnasium</code>) to turn each into a chip. Previously used venues appear alphabetically in the dropdown.</li>
                  <li><strong>Automatic Grade & SYP Lanes:</strong> Activities automatically align into Grade 7–12 columns. <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">SYP (Bio/Chem/Phys)</code> activities share Grade 11–12 sub-lanes by default and automatically expand into dedicated lanes if a regular Grade 11/12 activity overlaps.</li>
                  <li><strong>Conflict Detection:</strong> Overlapping events sharing a grade/participant tag turn dark with a <strong>⚠️ TAG CONFLICT</strong> badge; overlapping events sharing any venue get a blue border with a <strong>⚠️ VENUE CONFLICT</strong> badge.</li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-2">3. Save Points, Sandbox Links & Backups</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                  <li><strong>Save Points (Up to 20):</strong> Bookmark named snapshots of the Master Schedule and revert to any checkpoint unlimited times without losing other save points.</li>
                  <li><strong>Sandbox Links:</strong> Generate isolated editable copies for unit heads or reviewers. Collaborators can test changes safely without altering the Master Schedule; you can click <strong>Inspect</strong> and <strong>Apply Sandbox to Master Schedule</strong> when ready.</li>
                  <li><strong>Tags, Units & JSON Backup:</strong> Use <strong>Manage Tags & Units</strong> to customize tag colors/order or reorder STEM units, and the <strong>Layers icon</strong> in the header to export/import full JSON backups.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end mt-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAdminManualOpen(false)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition"
              >
                Close Manual
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: Settings & Data Management Modal (Admin & Master Schedule Only) */}
      {isSettingsOpen && canEditStructure && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold flex items-center space-x-2">
                <Layers className="w-5 h-5 text-indigo-500" />
                <span>Settings & Data Management</span>
              </h2>
              <button onClick={() => setIsSettingsOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">JSON Backup Options</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ activities, tags, stemUnits, savedVenues, savePoints }, null, 2));
                      const downloadAnchor = document.createElement('a');
                      downloadAnchor.setAttribute("href", dataStr);
                      downloadAnchor.setAttribute("download", `ymsat_2027_schedule_backup.json`);
                      document.body.appendChild(downloadAnchor);
                      downloadAnchor.click();
                      downloadAnchor.remove();
                    }}
                    className="p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex flex-col items-center justify-center text-xs font-semibold space-y-1"
                  >
                    <Download className="w-5 h-5 text-blue-500" />
                    <span>Export JSON</span>
                  </button>

                  <label className="p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex flex-col items-center justify-center text-xs font-semibold space-y-1 cursor-pointer">
                    <Upload className="w-5 h-5 text-emerald-500" />
                    <span>Import JSON</span>
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            try {
                              const parsed = JSON.parse(event.target.result);
                              if (Array.isArray(parsed.activities)) {
                                saveToCloud(
                                  parsed.activities,
                                  parsed.tags || tags,
                                  parsed.stemUnits || stemUnits,
                                  true,
                                  Array.isArray(parsed.savedVenues) ? parsed.savedVenues : savedVenues,
                                  Array.isArray(parsed.savePoints) ? parsed.savePoints.slice(0, MAX_SAVE_POINTS) : savePoints
                                );
                                setIsSettingsOpen(false);
                                alert("Schedule backup successfully imported!");
                              }
                            } catch (err) {
                              alert("Invalid JSON schedule file.");
                            }
                          };
                          reader.readAsText(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => {
                    setConfirmDialog({
                      title: "Reset Schedule Data",
                      message: "Are you sure you want to restore default Opening Program activity, tags, and STEM units?",
                      onConfirm: () => {
                        saveToCloud(DEFAULT_INITIAL_ACTIVITIES, DEFAULT_TAGS, DEFAULT_STEM_UNITS, true, DEFAULT_SAVED_VENUES, savePoints);
                        setIsSettingsOpen(false);
                        setConfirmDialog(null);
                      }
                    });
                  }}
                  className="w-full text-center text-xs text-rose-500 hover:text-rose-600 font-semibold py-1.5"
                >
                  Reset to Default Opening Program, Tags & Units
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 7: Confirmation Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-sm rounded-2xl border shadow-2xl p-5 ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center space-x-2 text-amber-500 mb-2">
              <ShieldAlert className="w-6 h-6" />
              <h3 className="font-bold text-base">{confirmDialog.title}</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              {confirmDialog.message}
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-md"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 8: Admin Login Modal */}
      {isLoginModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-sm rounded-2xl border shadow-2xl p-6 ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Admin Login</h3>
              <button onClick={() => setIsLoginModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-600 dark:text-slate-400">Email Address</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-blue-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-600 dark:text-slate-400">Password</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-blue-500 focus:outline-none ${darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                />
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-md transition"
                >
                  Sign In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 9: Labeled Save Points Modal (Admin & Master Schedule Only) */}
      {isSavePointsModalOpen && canEditStructure && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-xl rounded-2xl border shadow-2xl p-6 transition-all max-h-[90vh] flex flex-col ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="bg-amber-500/15 p-2 rounded-xl text-amber-500">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold flex items-center space-x-2">
                    <span>Schedule Save Points</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                      {savePoints.length} / {MAX_SAVE_POINTS}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bookmark snapshots of your schedule and revert to any point unlimited times.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsSavePointsModalOpen(false);
                  setEditingSavePointId(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Feedback Banner */}
            {savePointFeedback && (
              <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>{savePointFeedback}</span>
              </div>
            )}

            {/* Create New Save Point Form */}
            <form
              onSubmit={handleCreateSavePoint}
              className={`mt-4 p-3.5 rounded-xl border space-y-2.5 ${
                darkMode
                  ? 'border-amber-800/50 bg-amber-950/20'
                  : 'border-amber-200 bg-amber-50/60'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                <span>Create New Save Point</span>
                <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  Captures {activities.length} {activities.length === 1 ? 'activity' : 'activities'}, tags &amp; STEM units
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  maxLength={80}
                  disabled={savePoints.length >= MAX_SAVE_POINTS}
                  placeholder={
                    savePoints.length >= MAX_SAVE_POINTS
                      ? 'Limit of 20 save points reached — delete one below first'
                      : `Label (e.g. "Draft v1", "Before SYP Split", "Approved by Chair")`
                  }
                  value={newSavePointLabel}
                  onChange={(e) => setNewSavePointLabel(e.target.value)}
                  className={`flex-1 px-3 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:opacity-50 ${
                    darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
                  }`}
                />
                <button
                  type="submit"
                  disabled={savePoints.length >= MAX_SAVE_POINTS}
                  className="bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition flex items-center space-x-1.5 flex-shrink-0"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save Point</span>
                </button>
              </div>
            </form>

            {/* Saved Checkpoints List */}
            <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-2 min-h-[160px]">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                <span>Saved Checkpoints ({savePoints.length})</span>
                <span>Non-Destructive Revert</span>
              </div>

              {savePoints.length === 0 ? (
                <div className={`p-8 rounded-xl border border-dashed text-center space-y-1.5 ${darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-300 bg-slate-50'}`}>
                  <History className="w-7 h-7 mx-auto text-slate-400 opacity-60" />
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">No save points yet</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Enter a label above and click <strong>Save Point</strong> to bookmark your current schedule state.
                  </p>
                </div>
              ) : (
                savePoints.map((point) => {
                  const isEditingThis = editingSavePointId === point.id;
                  return (
                    <div
                      key={point.id}
                      className={`p-3 rounded-xl border transition flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                        darkMode
                          ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        {isEditingThis ? (
                          <div className="flex items-center space-x-1.5">
                            <input
                              type="text"
                              autoFocus
                              maxLength={80}
                              value={editingSavePointLabelInput}
                              onChange={(e) => setEditingSavePointLabelInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveRenameSavePoint(point.id);
                                } else if (e.key === 'Escape') {
                                  setEditingSavePointId(null);
                                }
                              }}
                              className={`flex-1 px-2.5 py-1 text-xs font-bold rounded-lg border focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                                darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameSavePoint(point.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                              title="Save Label"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSavePointId(null)}
                              className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                                {point.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStartRenameSavePoint(point)}
                                className="p-1 rounded text-slate-400 hover:text-amber-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition flex-shrink-0"
                                title="Rename Save Point"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              <span className="flex items-center space-x-1">
                                <Clock className="w-3 h-3" />
                                <span>{formatSaveTimestamp(point.createdAt)}</span>
                              </span>
                              <span>•</span>
                              <span>{point.activityCount} {point.activityCount === 1 ? 'activity' : 'activities'}</span>
                            </div>
                          </>
                        )}
                      </div>

                      {!isEditingThis && (
                        <div className="flex items-center space-x-1.5 flex-shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() => handleRevertToSavePoint(point)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition flex items-center space-x-1"
                            title="Restore schedule to this save point (this save point remains saved)"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revert</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavePoint(point)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-400/60 hover:bg-red-500/10 transition"
                            title="Delete Save Point"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Tip: Save points persist in cloud sync &amp; JSON backups.
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsSavePointsModalOpen(false);
                  setEditingSavePointId(null);
                }}
                className="bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-1.5 rounded-lg text-xs font-bold shadow transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 10: Admin Sandbox Mirror Links Modal (Visible ONLY to Signed-In Admin) */}
      {isSandboxModalOpen && isAdmin && !isReadOnly && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl p-6 transition-all max-h-[90vh] flex flex-col ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="bg-purple-500/15 p-2 rounded-xl text-purple-500">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold flex items-center space-x-2">
                    <span>Sandbox Mirror Links</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                      {sandboxesList.length} Active
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Generate isolated editable links for collaborators. Recipients can edit activities without affecting the master schedule.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsSandboxModalOpen(false);
                  setEditingSandboxId(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Feedback Toast */}
            {sandboxFeedback && (
              <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>{sandboxFeedback}</span>
              </div>
            )}

            {/* Create Sandbox Form */}
            {!isSandboxMode ? (
              <form
                onSubmit={handleCreateSandbox}
                className={`mt-4 p-3.5 rounded-xl border space-y-2.5 ${
                  darkMode
                    ? 'border-purple-800/50 bg-purple-950/20'
                    : 'border-purple-200 bg-purple-50/60'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-purple-800 dark:text-purple-300">
                  <span>Generate New Sandbox Copy</span>
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    Clones current Master ({activities.length} activities)
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    maxLength={80}
                    placeholder='Recipient / Purpose Label (e.g. "Bio Unit Review", "Draft for Sir Juan")'
                    value={newSandboxLabel}
                    onChange={(e) => setNewSandboxLabel(e.target.value)}
                    className={`flex-1 px-3 py-2 text-xs rounded-lg border focus:ring-2 focus:ring-purple-500 focus:outline-none ${
                      darkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  />
                  <button
                    type="submit"
                    className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition flex items-center space-x-1.5 flex-shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create &amp; Copy Link</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>You are currently inspecting a sandbox copy. Exit to Master to generate a new sandbox from the master calendar.</span>
                <button
                  onClick={() => {
                    setIsSandboxModalOpen(false);
                    window.location.hash = '';
                  }}
                  className="ml-3 px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold flex-shrink-0"
                >
                  Exit to Master
                </button>
              </div>
            )}

            {/* Existing Sandboxes List */}
            <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-2 min-h-[160px]">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                <span>Generated Sandbox Mirrors ({sandboxesList.length})</span>
                <span>Inspect • Copy Link • Delete</span>
              </div>

              {sandboxesList.length === 0 ? (
                <div className={`p-8 rounded-xl border border-dashed text-center space-y-1.5 ${darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-300 bg-slate-50'}`}>
                  <GitBranch className="w-7 h-7 mx-auto text-slate-400 opacity-60" />
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">No sandbox links generated yet</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Create a sandbox link above to let someone propose schedule edits safely in an isolated mirror.
                  </p>
                </div>
              ) : (
                sandboxesList.map((sb) => {
                  const isEditingThis = editingSandboxId === sb.id;
                  const isCurrentlyOpen = sandboxId === sb.id;
                  const sbActCount = Array.isArray(sb.activities) ? sb.activities.length : 0;

                  return (
                    <div
                      key={sb.id}
                      className={`p-3 rounded-xl border transition flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                        isCurrentlyOpen
                          ? 'border-purple-500 bg-purple-500/10'
                          : darkMode
                          ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        {isEditingThis ? (
                          <div className="flex items-center space-x-1.5">
                            <input
                              type="text"
                              autoFocus
                              maxLength={80}
                              value={editingSandboxLabelInput}
                              onChange={(e) => setEditingSandboxLabelInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveRenameSandbox(sb.id);
                                } else if (e.key === 'Escape') {
                                  setEditingSandboxId(null);
                                }
                              }}
                              className={`flex-1 px-2.5 py-1 text-xs font-bold rounded-lg border focus:ring-2 focus:ring-purple-500 focus:outline-none ${
                                darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameSandbox(sb.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                              title="Save Label"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSandboxId(null)}
                              className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                                {sb.label || 'Untitled Sandbox'}
                              </span>
                              {isCurrentlyOpen && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-600 text-white">
                                  Active
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleStartRenameSandbox(sb)}
                                className="p-1 rounded text-slate-400 hover:text-purple-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition flex-shrink-0"
                                title="Rename Sandbox"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              <span>Created: {formatSaveTimestamp(sb.createdAt)}</span>
                              {sb.updatedAt && sb.updatedAt !== sb.createdAt && (
                                <>
                                  <span>•</span>
                                  <span className="text-purple-600 dark:text-purple-400 font-semibold">
                                    Edited: {formatSaveTimestamp(sb.updatedAt)}
                                  </span>
                                </>
                              )}
                              <span>•</span>
                              <span>{sbActCount} {sbActCount === 1 ? 'act' : 'acts'}</span>
                            </div>
                          </>
                        )}
                      </div>

                      {!isEditingThis && (
                        <div className="flex items-center space-x-1.5 flex-shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() => {
                              const url = getSandboxShareUrl(sb.id);
                              navigator.clipboard.writeText(url).then(() => {
                                showSandboxToast(`Copied link for "${sb.label || 'Sandbox'}"!`);
                              });
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition flex items-center space-x-1 ${
                              darkMode
                                ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                                : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                            }`}
                            title="Copy Shareable Sandbox URL"
                          >
                            <Copy className="w-3.5 h-3.5 text-purple-500" />
                            <span>Copy Link</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsSandboxModalOpen(false);
                              window.location.hash = `sandbox=${sb.id}`;
                            }}
                            className="bg-purple-600 hover:bg-purple-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition flex items-center space-x-1"
                            title="Open & Inspect this Sandbox in the Calendar"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSandbox(sb)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-400/60 hover:bg-red-500/10 transition"
                            title="Delete Sandbox Link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Recipients can add, edit, drag &amp; delete activities inside their sandbox only.
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsSandboxModalOpen(false);
                  setEditingSandboxId(null);
                }}
                className="bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-1.5 rounded-lg text-xs font-bold shadow transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center py-4 text-xs text-slate-400 dark:text-slate-600 border-t border-slate-200/50 dark:border-slate-800/50 mt-auto no-print">
        YMSAT 2027 Schedule Planner • Real-time Multi-User Sync Engine
      </footer>
    </div>
  );
}