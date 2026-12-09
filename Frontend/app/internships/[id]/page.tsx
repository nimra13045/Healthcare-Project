"use client";
import {useParams} from 'next/navigation';
import PublicInternships from '@/components/internships/PublicInternships';
export default function InternshipPage(){const {id}=useParams<{id:string}>();return <PublicInternships key={id} id={id}/>;}
