const {defineConfig}=require('@playwright/test')
module.exports=defineConfig({
 use:{launchOptions:{firefoxUserPrefs:{
  'media.autoplay.default':0,
  'media.autoplay.block-webaudio':false
 }}}
})
