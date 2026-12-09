import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadAuth } from './auth-test-utils.mjs';
const {load}=loadAuth();
const search=load('lib/doctor-search.ts');
test('shared city/specialization catalogs are sorted, unique and include required options',()=>{
  for(const list of [search.PAKISTANI_CITIES,search.SPECIALIZATIONS]) {
    assert.equal(new Set(list).size,list.length);
    assert.equal(JSON.stringify(list),JSON.stringify([...list].sort((a,b)=>a.localeCompare(b,'en'))));
  }
  assert.equal(search.SPECIALIZATIONS.length,25);
  for(const city of ['Lahore','Karachi','Mandi Bahauddin','Mirpur (AJK)','Dera Ismail Khan','Muzaffarabad','Skardu']) assert.ok(search.PAKISTANI_CITIES.includes(city));
  assert.ok(search.PAKISTANI_CITIES.length>100);
});
test('homepage URL carries all canonical filters with correct encoding and empty defaults',()=>{
  assert.equal(search.doctorSearchUrl('','',''),'/finddoctor');
  const url=new URL(search.doctorSearchUrl(' Dr Ali & Sons ','Cardiology',' lahore, Pakistan '),'http://localhost');
  assert.equal(url.pathname,'/finddoctor');assert.equal(url.searchParams.get('q'),'Dr Ali & Sons');
  assert.equal(url.searchParams.get('specialization'),'Cardiologist');assert.equal(url.searchParams.get('city'),'Lahore');
});
test('name, city and specialty match together; legacy labels work without modifying data',()=>{
  const doctor={name:'Dr Ali',specialty:'Cardiology',city:'lahore, Pakistan'};
  assert.ok(search.matchesDoctorSearch(doctor,'ali',['Cardiologist'],'Lahore'));
  assert.ok(!search.matchesDoctorSearch(doctor,'ali',['Dentist'],'Lahore'));
  assert.ok(!search.matchesDoctorSearch(doctor,'ali',['Cardiologist'],'Karachi'));
  assert.ok(!search.matchesDoctorSearch(doctor,'sara',['Cardiologist'],'Lahore'));
  assert.ok(search.matchesDoctorSearch(doctor,'',[],''));
  assert.equal(doctor.specialty,'Cardiology');
});
test('custom stored professional details remain selectable, without inventing doctor data',()=>{
  const options=search.searchOptions(search.SPECIALIZATIONS,['Cardiology','Custom specialty'],search.canonicalSpecialization);
  assert.equal(options.filter(v=>v==='Cardiologist').length,1);
  assert.ok(options.includes('Custom specialty'));
  assert.equal(search.canonicalCity('Custom town'),'Custom town');
});
const SearchOption=load('components/doctors/SearchOption.tsx').default;
test('search dropdown renders a labelled accessible combobox',()=>{
  const html=renderToStaticMarkup(React.createElement(SearchOption,{options:search.PAKISTANI_CITIES,value:'',onChange:()=>{},label:'City',allLabel:'All Cities'}));
  assert.match(html,/role="combobox"/);assert.match(html,/All Cities/);assert.match(html,/>City</);
});
test('selection and clearing propagate values; only registration permits custom typed values',()=>{
  const values=[];
  const element=SearchOption({options:['Lahore'],value:'',label:'City',allLabel:'All Cities',onChange:v=>values.push(v)});
  element.props.onChange(null,'Lahore');element.props.onChange(null,null);
  element.props.onInputChange(null,'Not selected','input');
  assert.deepEqual(values,['Lahore','']);
  const registration=SearchOption({options:['Lahore'],value:'',label:'City',freeSolo:true,onChange:v=>values.push(v)});
  registration.props.onInputChange(null,'Custom town','input');
  assert.equal(values.at(-1),'Custom town');
});
