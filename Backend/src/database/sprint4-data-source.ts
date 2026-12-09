import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { developmentTarget, requireExecutionApproval, requireWriteApproval } from './dev-target.js';
import { InternshipWorkflow1792886400000 } from '../migrations/1792886400000-InternshipWorkflow.js';
import { OrganizationParticipation1793059200000 } from '../migrations/1793059200000-OrganizationParticipation.js';
// Dedicated opt-in data source; never loaded by the runtime or Phase 3 CLI.
requireExecutionApproval(process.env);
requireWriteApproval(process.env,'sprint4-migration');
export default new DataSource({type:'postgres',...developmentTarget(process.env),entities:[],migrations:[InternshipWorkflow1792886400000, OrganizationParticipation1793059200000],synchronize:false,migrationsRun:false,installExtensions:false,migrationsTransactionMode:'all',logging:false});
