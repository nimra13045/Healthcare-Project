import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

export enum UserRole {
  ADMIN = 'admin',
  STUDENT = 'student',
  PATIENT = 'patient',
  DOCTOR = 'doctor', 
  ORGANIZATION = 'organization', 
}

@Entity('users')
export class User {
  @Column({ type: 'varchar', length: 40, nullable: true })
  organizationCategory: string | null;
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.STUDENT,
  })
  role: UserRole;

  // --- Doctor Specific Fields ---
  @Column({ nullable: true })
  specialization: string;

  @Column({ nullable: true, type: 'decimal' })
  consultationFee: number;

  @Column({ default: false })
  isVerified: boolean; // Jab tak admin verify na kare, false rahega (frontend gating ke liye)

  @Column({ default: false })
  isTopDoctor: boolean; // Home page par top doctors show karne ke liye

  @Column({ type: 'varchar', nullable: true, length: 200 })
  name: string | null;

  @Column({ type: 'text', nullable: true })
  qualifications: string | null;

  @Column({ type: 'varchar', nullable: true, length: 100 })
  licenseNumber: string | null;

  @Column({ type: 'varchar', nullable: true, length: 200 })
  clinicName: string | null;

  @Column({ type: 'text', nullable: true })
  clinicAddress: string | null;

  @Column({ type: 'varchar', nullable: true, length: 120 })
  city: string | null;

  @Column({ type: 'varchar', nullable: true, length: 32 })
  gender: string | null;

  @Column({ type: 'text', nullable: true, array: true })
  languages: string[] | null;

  @Column({ type: 'text', nullable: true, array: true })
  consultationTypes: string[] | null;

  @Column({ type: 'integer', nullable: true })
  experienceYears: number | null;

  @Column({ type: 'text', nullable: true })
  about: string | null;

  @Column({ type: 'text', nullable: true, array: true })
  services: string[] | null;

  @Column({ type: 'timestamptz', nullable: true })
  verificationRejectedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  verificationRejectionReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  verificationReviewedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  verificationReviewedBy: string | null;

  @Column({ type: 'varchar', nullable: true, length: 120 })
  profilePhotoKey: string | null;

  @Column({ type: 'varchar', nullable: true, length: 64 })
  profilePhotoMime: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
