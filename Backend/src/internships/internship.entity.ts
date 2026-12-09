import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { User } from '../users/user.entity.js';
import type { Application } from './application.entity.js';

@Entity('internships')
export class Internship {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column('text')
  description: string;

  @Column()
  companyName: string;

  @Column()
  location: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  internshipType: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  eligibleDegree: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  eligibleSemester: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  duration: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  hours: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  stipendType: string | null;

  @Column({ type: 'text', nullable: true })
  responsibilities: string | null;

  @Column({ type: 'text', nullable: true })
  requiredSkills: string | null;

  @Column({ type: 'text', nullable: true })
  qualifications: string | null;

  @Column({ type: 'text', nullable: true })
  benefits: string | null;

  @Column({ type: 'text', nullable: true })
  applicationInstructions: string | null;

  @Column({ type: 'date', nullable: true })
  startDate: string | null;

  @Column({ type: 'date', nullable: true })
  endDate: string | null;

  @Column({ type: 'date', nullable: true })
  applicationDeadline: string | null;

  @Column({ type: 'integer', nullable: true }) seats: number | null;
  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  stipendAmount: string | null;
  @Column({ type: 'varchar', length: 16, default: 'Draft' })
  moderationStatus: string;
  @Column({ default: false }) isActive: boolean;
  @Column({ type: 'integer', default: 1 }) revision: number;
  @Column({ type: 'uuid', nullable: true }) reviewedBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) reviewedAt: Date | null;
  @Column({ type: 'text', nullable: true }) rejectionReason: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'CASCADE' })
  organization: User;

  @OneToMany('Application', (application: any) => application.internship)
  applications: Application[];
}
