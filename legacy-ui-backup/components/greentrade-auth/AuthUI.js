import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { BotanicalBackground, PaperLayers, BrandMark, Icon, Sprout, GoogleMark } from './AuthArt';
const h = React.createElement;
export const colors = { ink:'#193e32', green:'#204f24', cream:'#f3eee5', muted:'#86918e', line:'#e7e0d6' };
export const text = (value, style, extra = {}) => h(Text, { style:[styles.text,style], ...extra }, value);

export function AuthShell({ login=false, navigation, children }) {
  const { width } = useWindowDimensions();
  const wide = Math.min(width,480);
  return h(SafeAreaView,{style:styles.safe,edges:['top','bottom']},
    h(StatusBar,{style:'dark'}),
    h(KeyboardAvoidingView,{style:{flex:1},behavior:Platform.OS==='ios'?'padding':'height'},
      h(ScrollView,{keyboardShouldPersistTaps:'handled',keyboardDismissMode:'on-drag',contentContainerStyle:styles.scroll},
        h(View,{style:[styles.stage,{width:wide,minHeight:login?820:844}]},
          h(PaperLayers,{login}),
          children,
          h(BotanicalBackground,{login}),
          !login && h(Pressable,{style:styles.back,accessibilityRole:'button',accessibilityLabel:'Back to login',onPress:()=>navigation.canGoBack()?navigation.goBack():navigation.navigate('Login')},h(Icon,{name:'back',size:19})),
        ),
      ),
    ),
  );
}
export function Brand({ style }) {
  return h(View,{style:[styles.brand,style],accessible:true,accessibilityLabel:'GreenTrade'},
    h(BrandMark,{size:66}),text('GreenTrade',styles.wordmark),h(Ornament));
}
export function Ornament({ small=false }) {
  return h(View,{style:[styles.ornament,small&&{marginVertical:3}]},
    h(View,{style:[styles.rule,{width:small?18:35}]}),h(Sprout,{size:small?10:12}),h(View,{style:[styles.rule,{width:small?18:35}]}));
}
export function Heading({ title, subtitle }) {
  return h(View,{style:styles.heading},h(View,{style:styles.titleRow},text(title,styles.title,{numberOfLines:1,adjustsFontSizeToFit:true,minimumFontScale:0.8}),h(Sprout,{size:19})),text(subtitle,styles.subtitle));
}
export function Field({ label, icon, password=false, inputRef, error, ...props }) {
  const [visible,setVisible] = useState(false);
  const [focused,setFocused] = useState(false);
  return h(View,{style:styles.fieldGroup},text(label,styles.label),
    h(View,{style:[styles.inputFrame,focused&&styles.focused,error&&{borderColor:'#a65040'}]},
      h(Icon,{name:icon,size:17}),
      h(TextInput,{ref:inputRef,style:styles.input,placeholderTextColor:'#8b9698',accessibilityLabel:label,
        autoCorrect:false,secureTextEntry:password&&!visible,onFocus:()=>setFocused(true),onBlur:()=>setFocused(false),...props}),
      password && h(Pressable,{onPress:()=>setVisible(v=>!v),style:styles.eye,accessibilityRole:'button',accessibilityLabel:visible?'Hide password':'Show password'},h(Icon,{name:visible?'eyeOff':'eye',size:18,color:'#89979b'})),
    ),error&&text(error,styles.error));
}
export function PrimaryButton({ label, onPress, loading, disabled }) {
  return h(Pressable,{onPress,disabled:loading||disabled,accessibilityRole:'button',accessibilityLabel:label,accessibilityState:{disabled:!!(loading||disabled),busy:!!loading},style:({pressed})=>[styles.primary,pressed&&{opacity:0.82},disabled&&{opacity:0.55}]},
    h(LinearGradient,{colors:['#295a29','#124318'],start:{x:0,y:0},end:{x:1,y:1},style:styles.primaryFill},
      loading?h(ActivityIndicator,{color:'#fff',size:'small'}):text(label,styles.primaryText),
      h(View,{style:styles.arrow},h(Icon,{name:'arrow',size:19,color:'#e2e7d9'}))));
}
export function GoogleButton({ onPress, disabled }) {
  return h(Pressable,{onPress,disabled,accessibilityRole:'button',accessibilityLabel:'Continue with Google',style:({pressed})=>[styles.google,pressed&&{opacity:0.7}]},h(GoogleMark),text('Continue with Google',styles.googleText));
}
export function Divider() { return h(View,{style:styles.divider},h(View,{style:styles.dividerLine}),text('or',styles.or),h(View,{style:styles.dividerLine})); }
export function SwitchLink({ prompt, label, onPress }) {
  return h(View,{style:styles.switchRow},text(prompt,styles.switchText),h(Pressable,{onPress,accessibilityRole:'link',hitSlop:8},text(label,styles.link)));
}
export function RoleChoices({ role, setRole, disabled=false }) {
  return h(View,{style:{marginBottom:14}},text('I am signing up as',styles.label),h(View,{style:styles.roles},
    ...[{key:'farmer',title:'Farmer',desc:'Grow. Trade. Prosper.'},{key:'buyer',title:'Buyer',desc:'Source. Trade. Grow.'}].map(r=>h(Pressable,{key:r.key,onPress:()=>setRole(r.key),disabled,accessibilityRole:'radio',accessibilityLabel:r.title,accessibilityState:{checked:role===r.key,disabled},style:[styles.roleCard,role===r.key&&styles.roleSelected]},
      h(Icon,{name:r.key,size:31}),h(View,{style:{flex:1,marginLeft:7}},text(r.title,styles.roleTitle),text(r.desc,styles.roleDesc)),h(View,{style:styles.radio},role===r.key&&h(View,{style:styles.radioDot})),
    ))));
}
export function RememberRow({ value,onChange,onForgot,disabled }) {
  return h(View,{style:styles.rememberRow},
    h(Pressable,{onPress:()=>onChange(!value),disabled,accessibilityRole:'checkbox',accessibilityLabel:'Remember me',accessibilityState:{checked:value},style:styles.remember},
      h(View,{style:[styles.checkbox,value&&{backgroundColor:'#285a28',borderColor:'#285a28'}]},value&&h(Icon,{name:'check',size:12,color:'#fff'})),text('Remember me',styles.rememberText)),
    h(Pressable,{onPress:onForgot,disabled,accessibilityRole:'link',hitSlop:8},text('Forgot password?',styles.forgot)));
}
export function ImpactFooter() {
  return h(View,{style:styles.impact},
    h(View,{style:styles.impactHalf},h(View,{style:styles.impactIcon},h(Icon,{name:'farmer',size:25})),h(View,{style:{flex:1}},text('Farmer',styles.impactTitle),text('Manage your farms\nand earn credits',styles.impactText))),
    h(View,{style:styles.orBadge},text('or',{color:'#fff',fontSize:8})),
    h(View,{style:styles.impactHalf},h(View,{style:styles.impactIcon},h(Icon,{name:'buyer',size:25})),h(View,{style:{flex:1}},text('Business',styles.impactTitle),text('Support sustainability\nand grow impact',styles.impactText))));
}
export const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.cream},scroll:{flexGrow:1,alignItems:'center'},
  stage:{position:'relative',paddingBottom:30,overflow:'hidden',backgroundColor:colors.cream},
  text:{color:colors.ink,fontFamily:Platform.OS==='ios'?'Helvetica Neue':'sans-serif'},
  back:{position:'absolute',top:4,left:12,width:44,height:44,justifyContent:'center',alignItems:'center'},
  brand:{alignItems:'center'},wordmark:{fontFamily:Platform.OS==='ios'?'Georgia':'serif',fontSize:26,lineHeight:31,fontWeight:'600',color:'#315d2c'},
  ornament:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginVertical:10},rule:{height:1,backgroundColor:'#cbd2bc'},
  heading:{alignItems:'center',marginTop:15,marginBottom:15,paddingHorizontal:16},titleRow:{flexDirection:'row',alignItems:'center',gap:4},title:{flexShrink:1,fontSize:23,fontWeight:'700',letterSpacing:-0.5,lineHeight:29},
  subtitle:{fontSize:11.5,color:'#8a9598',textAlign:'center',lineHeight:16,marginTop:5},
  fieldGroup:{marginBottom:13},label:{fontSize:10.5,fontWeight:'600',marginBottom:7,lineHeight:12},
  inputFrame:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#e3dfd9',borderRadius:5,paddingLeft:11,minHeight:36,backgroundColor:'rgba(255,255,255,0.13)'},
  focused:{borderColor:'#6d8b5e',backgroundColor:'#fffdf8'},input:{flex:1,minWidth:0,paddingVertical:9,paddingHorizontal:11,fontSize:11.5,color:colors.ink},eye:{width:40,alignSelf:'stretch',alignItems:'center',justifyContent:'center'},
  primary:{borderRadius:6,overflow:'hidden',shadowColor:'#6b673c',shadowOpacity:0.15,shadowRadius:4,shadowOffset:{width:0,height:3},elevation:2},primaryFill:{minHeight:43,justifyContent:'center',alignItems:'center',paddingHorizontal:38},primaryText:{fontSize:13,color:'#f8f7ef',fontWeight:'500'},arrow:{position:'absolute',right:13},
  divider:{flexDirection:'row',alignItems:'center',marginVertical:8,gap:12},dividerLine:{flex:1,height:1,backgroundColor:'#dcd8ce'},or:{fontSize:10,color:'#7e8986'},
  google:{minHeight:37,borderWidth:1,borderColor:'#e5dfd6',borderRadius:7,flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center'},googleText:{fontSize:11,color:'#28342c'},
  switchRow:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',alignItems:'center',gap:4,marginTop:17},switchText:{fontSize:10.5,color:'#738080'},link:{fontSize:10.5,color:'#345d37',textDecorationLine:'underline'},
  roles:{flexDirection:'row',gap:9},roleCard:{flex:1,borderWidth:1,borderColor:'#e5dfd6',borderRadius:7,minHeight:55,paddingHorizontal:8,paddingTop:12,paddingBottom:8,flexDirection:'row',alignItems:'center'},roleSelected:{borderColor:'#74936b',backgroundColor:'#eeefe6'},roleTitle:{fontSize:11,fontWeight:'600'},roleDesc:{fontSize:7.5,lineHeight:11,color:'#78847a',marginTop:3},radio:{position:'absolute',right:6,top:6,width:13,height:13,borderRadius:7,borderWidth:1,borderColor:'#a1ac98',alignItems:'center',justifyContent:'center'},radioDot:{width:7,height:7,borderRadius:4,backgroundColor:'#345d2c'},
  rememberRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:17,marginTop:0},remember:{flexDirection:'row',gap:6,alignItems:'center',minHeight:28},checkbox:{width:13,height:13,borderWidth:1,borderColor:'#a9b1a2',borderRadius:3,alignItems:'center',justifyContent:'center'},rememberText:{fontSize:9.5},forgot:{fontSize:9.5,color:'#355e34'},
  impact:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#e8e1d6',borderRadius:15,paddingHorizontal:10,paddingVertical:15,marginTop:22},impactHalf:{flex:1,flexDirection:'row',alignItems:'center',gap:5},impactIcon:{width:34,height:39,borderWidth:1,borderColor:'#d6d9c9',borderRadius:20,justifyContent:'center',alignItems:'center'},impactTitle:{fontSize:8.5,fontWeight:'600'},impactText:{fontSize:7,lineHeight:10,marginTop:2},orBadge:{width:16,height:16,borderRadius:8,backgroundColor:'#285a28',alignItems:'center',justifyContent:'center',marginHorizontal:4},error:{fontSize:10,color:'#963e31',marginTop:5},
  card:{backgroundColor:'#f8f5f0',borderRadius:20,padding:24,borderWidth:1,borderColor:'#fffdf8',shadowColor:'#9f8c60',shadowOpacity:0.15,shadowRadius:10,shadowOffset:{width:0,height:6},elevation:4},
});
