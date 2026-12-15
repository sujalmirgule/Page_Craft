import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type AssistantLanguage = 'auto' | 'en' | 'hi' | 'hinglish';
export type ActionSafetyCategory = 'informational' | 'navigation' | 'low_risk_edit' | 'sensitive';

export interface IAssistantActionProposal {
  id: string;
  category: ActionSafetyCategory;
  type: string;
  label: string;
  description: string;
  route?: string;
  portfolioId?: string;
  payload?: Record<string, any>;
  requiresConfirmation: boolean;
  confirmed?: boolean;
  executedAt?: Date;
}

export interface IAiMessageItem {
  role: 'user' | 'assistant';
  content: string;
  language?: AssistantLanguage;
  actionProposal?: IAssistantActionProposal;
  createdAt: Date;
}

export interface IAiConversationSessionDocument extends Document {
  userId: Types.ObjectId;
  title: string;
  languageHint: AssistantLanguage;
  activeRoute: string;
  portfolioId?: Types.ObjectId;
  messages: IAiMessageItem[];
  createdAt: Date;
  updatedAt: Date;
}

const ActionProposalSubSchema = new Schema(
  {
    id: { type: String, required: true },
    category: {
      type: String,
      enum: ['informational', 'navigation', 'low_risk_edit', 'sensitive'],
      required: true,
    },
    type: { type: String, required: true },
    label: { type: String, required: true },
    description: { type: String, required: true },
    route: { type: String },
    portfolioId: { type: String },
    payload: { type: Schema.Types.Mixed },
    requiresConfirmation: { type: Boolean, default: true },
    confirmed: { type: Boolean, default: false },
    executedAt: { type: Date },
  },
  { _id: false }
);

const AiMessageSubSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    language: { type: String, enum: ['auto', 'en', 'hi', 'hinglish'], default: 'auto' },
    actionProposal: { type: ActionProposalSubSchema },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const AiConversationSessionSchema = new Schema<IAiConversationSessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'Pagecraft AI Assistant', trim: true, maxlength: 140 },
    languageHint: {
      type: String,
      enum: ['auto', 'en', 'hi', 'hinglish'],
      default: 'auto',
    },
    activeRoute: { type: String, default: '/dashboard', trim: true, maxlength: 200 },
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio' },
    messages: { type: [AiMessageSubSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'ai_conversations',
  }
);

AiConversationSessionSchema.index({ userId: 1, updatedAt: -1 });

export const AiConversationSession: Model<IAiConversationSessionDocument> =
  (mongoose.models.AiConversationSession as Model<IAiConversationSessionDocument>) ||
  mongoose.model<IAiConversationSessionDocument>('AiConversationSession', AiConversationSessionSchema);
