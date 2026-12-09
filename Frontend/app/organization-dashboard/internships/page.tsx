"use client";
import Link from 'next/link';
import {Container,Button} from '@mui/material';
import AccountProfile from '@/components/auth/AccountProfile';
import InternshipManagement from '@/components/internships/InternshipManagement';
export default function MyInternships(){return <AccountProfile><Container maxWidth="lg" sx={{py:4}}><Button component={Link} href="/organization-dashboard" sx={{mb:2}}>Dashboard</Button><InternshipManagement/></Container></AccountProfile>;}
