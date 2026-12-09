import { Entity, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, Column, Unique } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { Internship } from './internship.entity.js';

@Entity('applications')
@Unique('UQ_application_student_internship', ['student', 'internship'])
export class Application {
  @Column({ type: 'varchar', length: 24, nullable: true }) participationStatus: string | null;
  @Column({ type: 'date', nullable: true }) actualStartDate: string | null;
  @Column({ type: 'date', nullable: true }) completionDate: string | null;
  @Column({ type: 'uuid', nullable: true }) startConfirmedBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) startConfirmedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) acknowledgedBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) acknowledgedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) completedBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) completedAt: Date | null;
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ default: 'Pending' })
  status: string; // Pending, Accepted, Rejected

  @CreateDateColumn()
  appliedAt: Date;

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'CASCADE' })
  student: User;

  @ManyToOne('Internship', (internship: any) => internship.applications, { onDelete: 'CASCADE' })
  internship: Internship;
}
