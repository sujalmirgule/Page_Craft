import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type {
  ProfileAchievement,
  ProfileCertification,
  ProfileEducation,
  ProfileFieldProvenance,
  ProfileImportedSource,
  ProfileLanguage,
  ProfilePersonalInfo,
  ProfileProject,
  ProfileSkill,
  ProfileSocialLink,
  ProfileWorkExperience,
} from '@pagecraft/types';

export interface IProfessionalProfileDocument extends Document {
  userId: Types.ObjectId;
  personalInfo: ProfilePersonalInfo;
  headline: string;
  summary: string;
  workExperience: ProfileWorkExperience[];
  education: ProfileEducation[];
  skills: ProfileSkill[];
  projects: ProfileProject[];
  certifications: ProfileCertification[];
  achievements: ProfileAchievement[];
  languages: ProfileLanguage[];
  socialLinks: ProfileSocialLink[];
  contactInfo: {
    email?: string;
    phone?: string;
    location?: string;
    website?: string;
    availability?: string;
  };
  importedSources: ProfileImportedSource[];
  fieldProvenance: Record<string, ProfileFieldProvenance>;
  createdAt: Date;
  updatedAt: Date;
}

const ProfessionalProfileSchema = new Schema<IProfessionalProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    personalInfo: {
      type: Schema.Types.Mixed,
      default: () => ({ fullName: '', email: '', phone: '', location: '', website: '', avatarUrl: '' }),
    },
    headline: { type: String, default: '', trim: true, maxlength: 180 },
    summary: { type: String, default: '', trim: true, maxlength: 3000 },
    workExperience: { type: [Schema.Types.Mixed] as any, default: [] },
    education: { type: [Schema.Types.Mixed] as any, default: [] },
    skills: { type: [Schema.Types.Mixed] as any, default: [] },
    projects: { type: [Schema.Types.Mixed] as any, default: [] },
    certifications: { type: [Schema.Types.Mixed] as any, default: [] },
    achievements: { type: [Schema.Types.Mixed] as any, default: [] },
    languages: { type: [Schema.Types.Mixed] as any, default: [] },
    socialLinks: { type: [Schema.Types.Mixed] as any, default: [] },
    contactInfo: {
      type: Schema.Types.Mixed,
      default: () => ({}),
    },
    importedSources: { type: [Schema.Types.Mixed] as any, default: [] },
    fieldProvenance: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  {
    timestamps: true,
    collection: 'professional_profiles',
  }
);

ProfessionalProfileSchema.index({ userId: 1 }, { unique: true });

export const ProfessionalProfile: Model<IProfessionalProfileDocument> =
  (mongoose.models.ProfessionalProfile as Model<IProfessionalProfileDocument>) ||
  mongoose.model<IProfessionalProfileDocument>('ProfessionalProfile', ProfessionalProfileSchema);
