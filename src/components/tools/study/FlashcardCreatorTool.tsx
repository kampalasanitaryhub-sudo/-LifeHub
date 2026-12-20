import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ImagePlus,
  Layers,
  Plus,
  RotateCw,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace, type FlashcardDeck, type FlashcardItem } from '../../../context/WorkspaceContext';
import { CURATED_STUDY_FLASHCARD_DECKS } from '../../../tools/studyContentBank';
import {
  getFlashcardMedia,
  putFlashcardMedia,
  removeFlashcardMedia,
} from '../../../utils/studyStorage';
import type { FlashcardRating, StudyFlashcardMedia } from '../../../types/study';

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export const FlashcardCreatorTool: React.FC = () => {
  const { customDecks, saveCustomDeck, deleteCustomDeck } = useWorkspace();

  const allDecks = useMemo<FlashcardDeck[]>(() => {
    const customIds = new Set(customDecks.map((d) => d.id));
    const starters = CURATED_STUDY_FLASHCARD_DECKS.filter((d) => !customIds.has(d.id));
    return [...customDecks, ...starters];
  }, [customDecks]);

  const [subjectFilter, setSubjectFilter] = useState('All');
  const [selectedDeckId, setSelectedDeckId] = useState<string>(() => allDecks[0]?.id || '');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffleOrder, setShuffleOrder] = useState<string[] | null>(null);
  const [cardMedia, setCardMedia] = useState<StudyFlashcardMedia | null>(null);

  // Builder / Add card form
  const [mode, setMode] = useState<'study' | 'create-deck' | 'add-card'>('study');
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('English');
  const [newFolder, setNewFolder] = useState('General Revision');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [frontImagePreview, setFrontImagePreview] = useState<string | undefined>(undefined);
  const [backImagePreview, setBackImagePreview] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  const subjects = useMemo(() => {
    const set = new Set<string>(['All']);
    allDecks.forEach((d) => set.add(d.subject || 'General'));
    return Array.from(set);
  }, [allDecks]);

  const visibleDecks = useMemo(
    () =>
      subjectFilter === 'All'
        ? allDecks
        : allDecks.filter((d) => (d.subject || 'General') === subjectFilter),
    [allDecks, subjectFilter]
  );

  const activeDeck =
    visibleDecks.find((d) => d.id === selectedDeckId) || visibleDecks[0] || allDecks[0];

  const orderedCards = useMemo(() => {
    if (!activeDeck) return [];
    if (!shuffleOrder) return activeDeck.cards;
    const byId = new Map(activeDeck.cards.map((c) => [c.id, c]));
    return shuffleOrder.map((id) => byId.get(id)).filter((c): c is FlashcardItem => Boolean(c));
  }, [activeDeck, shuffleOrder]);

  const activeCard = orderedCards[cardIndex % Math.max(1, orderedCards.length)];

  useEffect(() => {
    let cancelled = false;
    if (!activeDeck || !activeCard) {
      setCardMedia(null);
      return;
    }
    getFlashcardMedia(activeDeck.id, activeCard.id).then((m) => {
      if (!cancelled) setCardMedia(m);
    });
    return () => {
      cancelled = true;
    };
  }, [activeDeck, activeCard]);

  const isCustomDeck = activeDeck
    ? customDecks.some((d) => d.id === activeDeck.id)
    : false;

  const ensureEditableDeck = async (): Promise<FlashcardDeck | null> => {
    if (!activeDeck) return null;
    if (isCustomDeck) return activeDeck;
    const cloned: FlashcardDeck = {
      id: `deck_${Date.now()}`,
      title: activeDeck.title,
      subject: activeDeck.subject || 'General',
      folder: activeDeck.folder || 'My Decks',
      cards: [...activeDeck.cards],
    };
    await saveCustomDeck(cloned);
    setSelectedDeckId(cloned.id);
    return cloned;
  };

  const handleRateCard = async (rating: FlashcardRating) => {
    if (!activeCard) return;
    const deck = await ensureEditableDeck();
    if (!deck) return;
    const updatedCards = deck.cards.map((c) =>
      c.id === activeCard.id
        ? { ...c, status: rating, mastered: rating === 'learned' || rating === 'easy' }
        : c
    );
    await saveCustomDeck({ ...deck, cards: updatedCards });
    setFlipped(false);
    setCardIndex((i) => (i + 1) % Math.max(1, orderedCards.length));
  };

  const handleShuffle = () => {
    if (!activeDeck) return;
    const ids = activeDeck.cards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffleOrder(ids);
    setCardIndex(0);
    setFlipped(false);
  };

  const handleCreateDeck = async () => {
    const title = newTitle.trim();
    if (!title) return;
    const created: FlashcardDeck = {
      id: `deck_${Date.now()}`,
      title: title.slice(0, 80),
      subject: newSubject.trim().slice(0, 40) || 'General',
      folder: newFolder.trim().slice(0, 50) || 'My Decks',
      cards: [
        {
          id: `c_${Date.now()}`,
          front: 'Sample Question (Edit or delete anytime)',
          back: 'Sample Answer',
          status: 'new',
        },
      ],
    };
    await saveCustomDeck(created);
    setSelectedDeckId(created.id);
    setNewTitle('');
    setShuffleOrder(null);
    setCardIndex(0);
    setMode('add-card');
    setNotice(`Created deck "${created.title}". Add your flashcards below.`);
  };

  const handleAddCard = async () => {
    if (!cardFront.trim() || !cardBack.trim()) return;
    const deck = await ensureEditableDeck();
    if (!deck) return;
    const cardId = `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hasImage = Boolean(frontImagePreview || backImagePreview);
    if (hasImage) {
      await putFlashcardMedia(deck.id, cardId, {
        frontImageDataUrl: frontImagePreview,
        backImageDataUrl: backImagePreview,
      });
    }
    const nextCards: FlashcardItem[] = [
      ...deck.cards,
      {
        id: cardId,
        front: cardFront.trim().slice(0, 300),
        back: cardBack.trim().slice(0, 500),
        status: 'new',
        mastered: false,
        hasImage,
      },
    ];
    await saveCustomDeck({ ...deck, cards: nextCards });
    setCardFront('');
    setCardBack('');
    setFrontImagePreview(undefined);
    setBackImagePreview(undefined);
    setShuffleOrder(null);
    setNotice('Flashcard added to deck.');
    setMode('study');
  };

  const handleDeleteCurrentCard = async () => {
    if (!activeCard || !activeDeck) return;
    const deck = await ensureEditableDeck();
    if (!deck) return;
    await removeFlashcardMedia(deck.id, activeCard.id);
    const remaining = deck.cards.filter((c) => c.id !== activeCard.id);
    await saveCustomDeck({ ...deck, cards: remaining });
    setCardIndex(0);
    setFlipped(false);
  };

  const handleExportJson = () => {
    if (!activeDeck) return;
    const blob = new Blob([JSON.stringify(activeDeck, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDeck.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let importedDeck: FlashcardDeck | null = null;
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as Partial<FlashcardDeck>;
        if (parsed && Array.isArray(parsed.cards)) {
          importedDeck = {
            id: `deck_${Date.now()}`,
            title: String(parsed.title || file.name.replace(/\.json$/i, '')).slice(0, 80),
            subject: String(parsed.subject || 'Imported').slice(0, 40),
            folder: String(parsed.folder || 'Imported').slice(0, 50),
            cards: parsed.cards
              .slice(0, 50)
              .filter((c) => c && c.front && c.back)
              .map((c, idx) => ({
                id: `imp_${idx}_${Date.now()}`,
                front: String(c.front).slice(0, 300),
                back: String(c.back).slice(0, 500),
                status: 'new',
              })),
          };
        }
      } else {
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const cards: FlashcardItem[] = lines.slice(0, 50).map((line, idx) => {
          const parts = line.split(',');
          return {
            id: `csv_${idx}_${Date.now()}`,
            front: (parts[0] || '').replace(/^"|"$/g, '').trim().slice(0, 300),
            back: (parts.slice(1).join(',') || '').replace(/^"|"$/g, '').trim().slice(0, 500),
            status: 'new' as const,
          };
        }).filter((c) => c.front && c.back);
        if (cards.length > 0) {
          importedDeck = {
            id: `deck_${Date.now()}`,
            title: file.name.replace(/\.csv$/i, '').slice(0, 80),
            subject: 'Imported CSV',
            folder: 'Imported',
            cards,
          };
        }
      }
      if (!importedDeck || importedDeck.cards.length === 0) {
        setNotice('Could not find valid flashcards (use JSON or CSV front,back lines).');
        return;
      }
      await saveCustomDeck(importedDeck);
      setSelectedDeckId(importedDeck.id);
      setCardIndex(0);
      setNotice(`Imported "${importedDeck.title}" (${importedDeck.cards.length} cards).`);
    } catch {
      setNotice('Invalid JSON or CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const learnedCount = activeDeck
    ? activeDeck.cards.filter((c) => c.status === 'learned' || c.mastered).length
    : 0;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Deck Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                Subject: {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMode(mode === 'create-deck' ? 'study' : 'create-deck')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" /> New Deck
          </button>

          <button
            type="button"
            onClick={() => setMode(mode === 'add-card' ? 'study' : 'add-card')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Plus className="h-3.5 w-3.5" /> Add Card
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-blue-500 cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Import JSON/CSV
            <input type="file" accept=".json,.csv,.txt" onChange={handleImportFile} className="hidden" />
          </label>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {mode === 'create-deck' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-display text-base font-bold">Create New Flashcard Deck</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Deck Title (e.g. Biology Cell Organelles)"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Subject"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              placeholder="Folder (e.g. Term 2)"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!newTitle.trim()}
              onClick={handleCreateDeck}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Create Deck
            </button>
            <button
              type="button"
              onClick={() => setMode('study')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {mode === 'add-card' && activeDeck && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">
              Add Flashcard to “{activeDeck.title}”
            </h3>
            <span className="text-[11px] text-slate-500">
              Text syncs to cloud; attached images stay privately on this device.
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <textarea
                rows={3}
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="Question / Front text..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5" /> Attach Front Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setFrontImagePreview(await resizeImageFile(f));
                  }}
                />
              </label>
              {frontImagePreview && (
                <img src={frontImagePreview} alt="Front preview" className="h-20 rounded-lg object-contain border border-slate-200 dark:border-slate-700" />
              )}
            </div>
            <div className="space-y-2">
              <textarea
                rows={3}
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="Answer / Back explanation..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5" /> Attach Back Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBackImagePreview(await resizeImageFile(f));
                  }}
                />
              </label>
              {backImagePreview && (
                <img src={backImagePreview} alt="Back preview" className="h-20 rounded-lg object-contain border border-slate-200 dark:border-slate-700" />
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!cardFront.trim() || !cardBack.trim()}
              onClick={handleAddCard}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Save Card
            </button>
            <button
              type="button"
              onClick={() => setMode('study')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Deck Selector Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Saved & Starter Decks ({visibleDecks.length})
          </div>
          {visibleDecks.map((d) => {
            const active = activeDeck?.id === d.id;
            const custom = customDecks.some((cd) => cd.id === d.id);
            return (
              <div
                key={d.id}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-500/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeckId(d.id);
                    setCardIndex(0);
                    setFlipped(false);
                    setShuffleOrder(null);
                  }}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {d.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {d.subject || 'General'} · {d.folder || 'Folder'} · {d.cards.length} cards
                  </div>
                </button>
                {custom && (
                  <button
                    type="button"
                    aria-label="Delete deck"
                    onClick={() => deleteCustomDeck(d.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </aside>

        {/* Interactive Flip Card Player */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          {!activeDeck || orderedCards.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Layers className="h-8 w-8 mx-auto text-slate-400" />
              <p className="text-sm text-slate-500">This deck has no cards yet. Click Add Card above.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {activeDeck.subject || 'General'} · Learned: <strong>{learnedCount}/{activeDeck.cards.length}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-semibold hover:border-blue-500"
                  >
                    <Shuffle className="h-3.5 w-3.5" /> Shuffle
                  </button>
                  {isCustomDeck && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentCard}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-rose-500 font-semibold hover:border-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Card
                    </button>
                  )}
                </div>
              </div>

              {/* Flip Surface */}
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[240px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 to-blue-50/40 dark:from-slate-950 dark:to-slate-900 p-6 flex flex-col items-center justify-center text-center gap-4 hover:border-blue-500 transition"
              >
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {flipped ? 'Answer (Tap to see Question)' : 'Question (Tap to Reveal Answer)'} ·{' '}
                  {activeCard.status || 'new'}
                </span>
                {flipped && cardMedia?.backImageDataUrl && (
                  <img
                    src={cardMedia.backImageDataUrl}
                    alt="Card back attachment"
                    className="max-h-36 rounded-lg object-contain"
                  />
                )}
                {!flipped && cardMedia?.frontImageDataUrl && (
                  <img
                    src={cardMedia.frontImageDataUrl}
                    alt="Card front attachment"
                    className="max-h-36 rounded-lg object-contain"
                  />
                )}
                <div className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 max-w-xl leading-relaxed">
                  {flipped ? activeCard.back : activeCard.front}
                </div>
              </button>

              {/* Rating & Navigation Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRateCard('difficult')}
                    className="rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    Mark Difficult
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('easy')}
                    className="rounded-xl border border-blue-300 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300"
                  >
                    Mark Easy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('learned')}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Mark Learned
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIndex((i) => (i - 1 + orderedCards.length) % orderedCards.length);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
                  >
                    Prev
                  </button>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {(cardIndex % orderedCards.length) + 1} / {orderedCards.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Flip
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIndex((i) => (i + 1) % orderedCards.length);
                    }}
                    className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
