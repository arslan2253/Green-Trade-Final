import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, saveSession } from '../../services/api';
import { tr, k } from '../../services/i18n';

// Validation messages stay English here (they're matched to fields by text in
// fieldForError) and are translated when displayed.

export default function useAuthForm({ signup=false, onLoggedIn, onGoogleSignIn, onForgotPassword }) {
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [role,setRole]=useState('farmer');
  const [receivingAccount,setReceivingAccount]=useState('');
  const [bankName,setBankName]=useState('');
  const [branchCode,setBranchCode]=useState('');
  const [remember,setRemember]=useState(true);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const busy=useRef(false), alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  async function commit(result) {
    if(!result?.token || !result?.user) throw new Error(k('The server did not return a valid session. Please try again.'));
    await saveSession(result.token,result.user);
    if(!signup && !remember) await AsyncStorage.multiRemove(['greentrade_token','greentrade_user']);
    if(alive.current) onLoggedIn(result.user);
  }
  async function run(request) {
    if(busy.current)return;
    busy.current=true;setLoading(true);setError('');
    try {await commit(await request())}
    catch(err){if(alive.current)setError(err?.message||k('Unable to connect. Please try again.'))}
    finally{busy.current=false;if(alive.current)setLoading(false)}
  }
  function submit() {
    if(busy.current)return;
    const cleanEmail=email.trim().toLowerCase();
    const cleanName=name.trim();

    if(signup){
      // ── Name (Latin or Urdu script) ─────────────────────────────
      if(!cleanName){setError(k('Full name is required.'));return}
      if(cleanName.length<3){setError(k('Name must be at least 3 characters.'));return}
      if(!/^[a-zA-Z\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s'-]+$/.test(cleanName)){setError(k('Name can only contain letters, spaces, hyphens, and apostrophes.'));return}
    }

    // ── Email (basic check for login, strict for signup) ──────────
    if(!cleanEmail){setError(k('Email address is required.'));return}
    if(signup){
      // Local part must start with a letter, min 2 chars before @, standard domain
      const emailRegex=/^[a-zA-Z][a-zA-Z0-9._%+\-]{1,}@[a-zA-Z0-9][a-zA-Z0-9\-]*\.[a-zA-Z]{2,}$/;
      if(!emailRegex.test(cleanEmail)){setError(k('Enter a valid email (e.g. yourname@gmail.com). Must start with a letter.'));return}
      if(cleanEmail.includes('..')){setError(k('Email address contains invalid consecutive dots.'));return}
    }

    // ── Password (basic check for login, strict for signup) ───────
    if(!password){setError(k('Password is required.'));return}
    if(signup){
      if(password.length<8){setError(k('Password must be at least 8 characters.'));return}
      if(!/[A-Z]/.test(password)){setError(k('Password must contain at least one uppercase letter (A–Z).'));return}
      if(!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(password)){setError(k('Password must contain at least one special character (e.g. @, #, !).'));return}
    }

    // ── Farmer bank fields ────────────────────────────────────────
    if(signup && role==='farmer'){
      if(!receivingAccount.trim()){setError(k('Bank account number is required.'));return}
      if(!/^\d{10,14}$/.test(receivingAccount.trim())){setError(k('Account number must be 10–14 digits.'));return}
      if(bankName.trim() && bankName.trim().length<2){setError(k('Please enter a valid bank name.'));return}
      if(branchCode.trim() && !/^\d{4,10}$/.test(branchCode.trim())){setError(k('Branch code must be 4–10 digits.'));return}
    }

    return run(()=>signup
      ? authApi.signup({name:cleanName,email:cleanEmail,password,role,receiving_account:receivingAccount.trim()||undefined,bank_name:bankName.trim()||undefined,branch_code:branchCode.trim()||undefined})
      : authApi.login({email:cleanEmail,password})
    );
  }
  function google() {
    if(typeof onGoogleSignIn!=='function'){
      Alert.alert(tr('Google sign-in unavailable'),tr('Please use your email and password to create an account.'));return;
    }
    return run(()=>onGoogleSignIn({role}));
  }
  async function forgot() {
    if(typeof onForgotPassword!=='function'){
      Alert.alert(tr('Password help'),tr('Password reset is not available in this version. Please contact GreenTrade support.'));return;
    }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){setError(k('Enter your email address first.'));return}
    if(busy.current)return;busy.current=true;setLoading(true);setError('');
    try {await onForgotPassword(email.trim());if(alive.current)Alert.alert(tr('Check your email'),tr('If an account exists for this address, password reset instructions will be sent.'))}
    catch(err){if(alive.current)setError(err?.message||k('Could not request a password reset.'))}
    finally{busy.current=false;if(alive.current)setLoading(false)}
  }
  return {name,setName,email,setEmail,password,setPassword,role,setRole,receivingAccount,setReceivingAccount,bankName,setBankName,branchCode,setBranchCode,remember,setRemember,loading,error,submit,google,forgot};
}
