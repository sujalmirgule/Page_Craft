import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bot,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Square,
  RotateCcw,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { apiRequest, getAccessToken, getApiBaseUrl } from '../lib/api';
import { getRecentDiagnostics } from '../lib/diagnostics';
import { useAuthStore } from '../stores/authStore';
import { useEditorStore } from '../stores/editorStore';
import { useToast } from './ToastProvider';

export type VoiceAgentState =
  | 'idle'
  | 'listening'
  | 'transcribing'
  | 'thinking'
  | 'speaking'
  | 'interrupted'
  | 'error';

export type LanguageHint = 'auto' | 'en' | 'hi' | 'hinglish';

interface ActionProposal {
  id: string;
  category: 'informational' | 'navigation' | 'low_risk_edit' | 'sensitive';
  type: string;
  label: string;
  description: string;
  route?: string;
  portfolioId?: string;
  payload?: Record<string, any>;
  requiresConfirmation: boolean;
  confirmed?: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  language?: LanguageHint;
  actionProposal?: ActionProposal | null;
}

export const VoiceAiAssistant: React.FC<{ portfolioId?: string }> = ({ portfolioId }) => {
  const { user } = useAuthStore();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [agentState, setAgentState] = useState<VoiceAgentState>('idle');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [languageHint, setLanguageHint] = useState<LanguageHint>('auto');
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [lastSpokenText, setLastSpokenText] = useState('');

  const [onboardingBanner, setOnboardingBanner] = useState(false);
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stopAudioPlayback = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const cleanupMicrophone = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMicrophone();
      stopAudioPlayback();
      abortControllerRef.current?.abort();
    };
  }, [cleanupMicrophone, stopAudioPlayback]);

  // Load assistant onboarding state & provider availability when authenticated
  useEffect(() => {
    if (!user) return;
    let mounted = true;
    apiRequest<{
      onboardingCompleted: boolean;
      onboardingDismissed: boolean;
      preferredLanguage: LanguageHint;
      providerConfigured: boolean;
    }>('/ai/assistant/state')
      .then((res) => {
        if (!mounted) return;
        setProviderConfigured(res.providerConfigured);
        setLanguageHint(res.preferredLanguage || 'auto');
        if (!res.onboardingCompleted && !res.onboardingDismissed) {
          setOnboardingBanner(true);
        }
      })
      .catch(() => {
        // silent
      });
    return () => {
      mounted = false;
    };
  }, [user]);

  const speakResponse = useCallback(
    (text: string, lang: LanguageHint) => {
      setLastSpokenText(text);
      if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAgentState('idle');
        return;
      }

      try {
        stopAudioPlayback();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang === 'hi' || lang === 'hinglish' ? 'hi-IN' : 'en-US';
        utterance.rate = 1.0;
        utterance.onstart = () => setAgentState('speaking');
        utterance.onend = () => setAgentState((s) => (s === 'speaking' ? 'idle' : s));
        utterance.onerror = () => setAgentState('idle');
        window.speechSynthesis.speak(utterance);
      } catch {
        setAgentState('idle');
      }
    },
    [muted, stopAudioPlayback]
  );

  const sendMessageToAssistant = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      stopAudioPlayback();
      setStatusError(null);
      setAgentState('thinking');
      setMessages((prev) => [...prev, { role: 'user', content: trimmed, language: languageHint }]);
      setTextInput('');

      try {
        const res = await apiRequest<{
          sessionId: string;
          reply: string;
          detectedLanguage: LanguageHint;
          actionProposal?: ActionProposal | null;
        }>('/ai/assistant/chat', {
          method: 'POST',
          body: {
            ...(sessionId ? { sessionId } : {}),
            message: trimmed,
            route: location.pathname,
            activeFeature: portfolioId ? 'visual-editor' : location.pathname.replace('/', '') || 'dashboard',
            ...(portfolioId ? { portfolioId } : {}),
            languageHint,
            diagnostics: getRecentDiagnostics(),
          },
        });

        setSessionId(res.sessionId);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.reply,
            language: res.detectedLanguage,
            actionProposal: res.actionProposal || null,
          },
        ]);
        speakResponse(res.reply, res.detectedLanguage);
      } catch (err: any) {
        const errMsg = err?.message || 'AI Assistant could not respond right now.';
        setStatusError(errMsg);
        setAgentState('error');
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `Unable to reach AI service: ${errMsg}` },
        ]);
      }
    },
    [languageHint, location.pathname, portfolioId, sessionId, speakResponse, stopAudioPlayback]
  );

  const transcribeAudioBlob = useCallback(
    async (blob: Blob) => {
      if (blob.size < 100) {
        setAgentState('idle');
        return;
      }
      setAgentState('transcribing');
      try {
        const token = getAccessToken();
        const resp = await fetch(
          `${getApiBaseUrl()}/ai/voice/transcribe?languageHint=${encodeURIComponent(languageHint)}`,
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': blob.type || 'audio/webm',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: blob,
          }
        );

        const json = await resp.json().catch(() => null);
        if (!resp.ok) {
          throw new Error(json?.error?.message || `Transcription failed (HTTP ${resp.status})`);
        }
        const transcript = String(json?.data?.text || '').trim();
        if (!transcript) {
          throw new Error('Could not recognize clear speech. Please speak again or type below.');
        }

        // Send recognized speech directly into multi-turn assistant pipeline
        await sendMessageToAssistant(transcript);
      } catch (err: any) {
        setStatusError(err?.message || 'Speech transcription failed. You can type your message below.');
        setAgentState('error');
      }
    },
    [languageHint, sendMessageToAssistant]
  );

  const startVoiceCapture = async () => {
    stopAudioPlayback();
    setStatusError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatusError('Microphone API is unavailable in this browser. Please type your message below.');
      setAgentState('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setAgentState('listening');

      // Voice Activity & live meter via Web Audio AnalyserNode
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      let hadSpeech = false;
      let silenceStart = performance.now();

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) chunks.push(evt.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const finalBlob = new Blob(chunks, { type: mime });
        cleanupMicrophone();
        void transcribeAudioBlob(finalBlob);
      };

      recorder.start();

      const monitor = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        setMicLevel(Math.min(1, rms * 5));

        if (rms > 0.035) {
          hadSpeech = true;
          silenceStart = performance.now();
        } else if (hadSpeech && performance.now() - silenceStart > 1500) {
          recorder.stop();
          return;
        }

        rafRef.current = requestAnimationFrame(monitor);
      };
      rafRef.current = requestAnimationFrame(monitor);
    } catch (err: any) {
      cleanupMicrophone();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setStatusError(
        denied
          ? 'Microphone permission denied. Allow microphone access or continue with text chat.'
          : err?.message || 'Unable to access microphone.'
      );
      setAgentState('error');
    }
  };

  const handleStopVoice = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupMicrophone();
      setAgentState('idle');
    }
  };

  const handleInterrupt = () => {
    stopAudioPlayback();
    cleanupMicrophone();
    setAgentState('interrupted');
  };

  const handleDismissOnboarding = async () => {
    setOnboardingBanner(false);
    try {
      await apiRequest('/ai/assistant/onboarding', {
        method: 'POST',
        body: { onboardingDismissed: true },
      });
    } catch {
      // ignore
    }
  };

  const handleConfirmAction = async (proposal: ActionProposal) => {
    if (proposal.category === 'navigation' && proposal.route) {
      navigate(proposal.route);
      return;
    }

    if (!sessionId) return;
    try {
      const res = await apiRequest<{ executed: boolean; summary: string; portfolio?: any }>(
        '/ai/assistant/confirm-action',
        {
          method: 'POST',
          body: { sessionId, actionId: proposal.id, confirmed: true },
        }
      );
      setMessages((prev) =>
        prev.map((m) =>
          m.actionProposal?.id === proposal.id
            ? { ...m, actionProposal: { ...m.actionProposal, confirmed: true } }
            : m
        )
      );
      if (res.portfolio && portfolioId) {
        useEditorStore.getState().loadPortfolio(res.portfolio);
      }
      notify('success', 'Action confirmed', res.summary);
    } catch (err: any) {
      notify('error', 'Action could not be completed', err?.message);
    }
  };

  if (!user) return null;

  return (
    <>
      {/* Onboarding Prompt Pill (Dismissible, non-blocking) */}
      {onboardingBanner && !open && (
        <div className="fixed bottom-20 right-4 z-40 max-w-xs rounded-3xl border border-[#777B52]/50 bg-[#FFFDF7] p-4 shadow-2xl space-y-2.5 text-[#191A16]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#777B52] text-xs font-bold">
              <Sparkles className="w-4 h-4" />
              <span>Welcome to Pagecraft!</span>
            </div>
            <button
              type="button"
              onClick={handleDismissOnboarding}
              aria-label="Dismiss welcome guide"
              className="text-[#4D4F40] hover:text-[#191A16]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#4D4F40] leading-relaxed">
            Want a step-by-step walkthrough via voice or chat to create and publish your first portfolio?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setOnboardingBanner(false);
                void sendMessageToAssistant(
                  'I am new to Pagecraft. Briefly introduce Pagecraft and guide me on my first step.'
                );
              }}
              className="flex-1 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
            >
              Start Guided Tour
            </button>
            <button
              type="button"
              onClick={handleDismissOnboarding}
              className="px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-xs text-[#4D4F40]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Floating Companion Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Pagecraft Voice & AI Companion"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#191A16] hover:bg-[#2E3028] text-[#F4D76B] border border-[#777B52]/40 font-semibold text-xs shadow-2xl transition-transform active:scale-95"
      >
        <Bot className="w-4 h-4" />
        <span>AI Voice Guide</span>
      </button>

      {/* Slide-over Voice & Chat Companion Drawer */}
      {open && (
        <aside
          aria-label="Pagecraft Voice AI Assistant"
          className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-[400px] max-h-[78vh] z-50 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-3.5 border-b border-[#E7E0D0] bg-[#FFF8E8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#777B52]/15 border border-[#777B52]/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-[#191A16] truncate">Pagecraft AI Companion</h2>
                <p className="text-[10px] font-mono text-[#777B52] capitalize">
                  State: {agentState} {providerConfigured === false ? '• Configure GROQ_API_KEY' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <select
                aria-label="Assistant language preference"
                value={languageHint}
                onChange={(e) => setLanguageHint(e.target.value as LanguageHint)}
                className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-lg px-1.5 py-1 text-[10px] text-[#191A16]"
              >
                <option value="auto">Auto (EN/HI)</option>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setMuted((m) => !m);
                  if (!muted) stopAudioPlayback();
                }}
                title={muted ? 'Unmute speech playback' : 'Mute speech playback'}
                className="p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40]"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Companion"
                className="p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Conversation Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs bg-[#FFFDF7]">
            {messages.length === 0 && (
              <div className="p-3.5 rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] space-y-2">
                <p className="font-semibold">Ask in English, Hindi, or Hinglish</p>
                <p className="text-[11px] text-[#4D4F40]">
                  Use your microphone or type below to learn Pagecraft, add blocks, fix errors, or navigate studio tools.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    'How do I create & publish my portfolio?',
                    'Bhai, mujhe naya portfolio banana hai, start kaise karun?',
                    'Why did my last save or upload fail?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessageToAssistant(prompt)}
                      className="text-left px-2.5 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#E7E0D0] hover:border-[#777B52] text-[11px] text-[#191A16]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#F4D76B]/35 border border-[#F4D76B] text-[#191A16]'
                      : 'bg-[#F5EFE0] border border-[#E7E0D0] text-[#191A16]'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.actionProposal && (
                  <div className="mt-1.5 max-w-[88%] rounded-2xl border border-[#777B52]/40 bg-[#FFF8E8] p-2.5 space-y-1.5 text-[11px]">
                    <p className="font-semibold text-[#191A16]">{msg.actionProposal.label}</p>
                    <p className="text-[#4D4F40]">{msg.actionProposal.description}</p>
                    {msg.actionProposal.confirmed ? (
                      <span className="inline-flex items-center gap-1 text-[#777B52] font-semibold">
                        <CheckCircle2 className="w-3 h-3" /> Completed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleConfirmAction(msg.actionProposal!)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold"
                      >
                        <span>
                          {msg.actionProposal.category === 'navigation'
                            ? 'Open Screen'
                            : 'Confirm & Apply'}
                        </span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

            {agentState === 'listening' && (
              <div className="p-2.5 rounded-xl border border-[#777B52] bg-[#FFF8E8] flex items-center justify-between text-[#777B52]">
                <span className="flex items-center gap-2 font-semibold">
                  <Mic className="w-3.5 h-3.5 animate-pulse" /> Listening... Speak now
                </span>
                <div className="w-16 h-1.5 bg-[#E7E0D0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#777B52] transition-all duration-75"
                    style={{ width: `${Math.round(micLevel * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {(agentState === 'transcribing' || agentState === 'thinking') && (
              <div className="flex items-center gap-2 text-[#4D4F40]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#777B52]" />
                <span>{agentState === 'transcribing' ? 'Transcribing audio...' : 'Thinking...'}</span>
              </div>
            )}

            {statusError && (
              <div role="alert" className="p-2.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                <span>{statusError}</span>
              </div>
            )}
          </div>

          {/* Voice + Text Controls */}
          <div className="p-3 border-t border-[#E7E0D0] bg-[#FFF8E8] space-y-2">
            <div className="flex items-center gap-1.5">
              {agentState === 'listening' ? (
                <button
                  type="button"
                  onClick={handleStopVoice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold"
                >
                  <MicOff className="w-3.5 h-3.5" /> Stop Mic
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceCapture}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                >
                  <Mic className="w-3.5 h-3.5" /> Speak
                </button>
              )}

              {agentState === 'speaking' && (
                <button
                  type="button"
                  onClick={handleInterrupt}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
                >
                  <Square className="w-3 h-3" /> Interrupt
                </button>
              )}

              {lastSpokenText && agentState !== 'speaking' && (
                <button
                  type="button"
                  onClick={() => speakResponse(lastSpokenText, languageHint)}
                  title="Repeat last spoken response"
                  className="p-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setSessionId(null);
                    setStatusError(null);
                  }}
                  title="Clear session messages"
                  className="ml-auto p-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40] hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessageToAssistant(textInput);
              }}
              className="flex gap-1.5"
            >
              <input
                aria-label="Message Pagecraft AI"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type or edit transcription..."
                className="flex-1 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] px-3.5 py-2 text-xs text-[#191A16] placeholder:text-[#7D7F6E] focus:border-[#777B52] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!textInput.trim() || agentState === 'thinking'}
                aria-label="Send message"
                className="px-3.5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-40 text-[#191A16] font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>
      )}
    </>
  );
};
