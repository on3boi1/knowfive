import assert from 'node:assert/strict';
import {test} from 'node:test';
import {W3mFrameSchema} from '../node_modules/@reown/appkit-wallet/dist/esm/src/W3mFrameSchema.js';
import {W3mFrameConstants} from '../node_modules/@reown/appkit-wallet/dist/esm/src/W3mFrameConstants.js';

test('patched Reown schemas preserve wallet frame and theme messages', () => {
 const ready={id:'frame-ready',type:W3mFrameConstants.FRAME_READY,payload:{version:'1.0.0'}};
 const theme={id:'theme',type:W3mFrameConstants.APP_SYNC_THEME,payload:{themeMode:'dark',themeVariables:{accent:'#456',radius:4}}};
 assert.deepEqual(W3mFrameSchema.frameEvent.parse(ready),ready);
 assert.deepEqual(W3mFrameSchema.appEvent.parse(theme),theme);
 assert.equal(W3mFrameSchema.appEvent.safeParse({...theme,payload:{themeMode:'invalid'}}).success,false);
});
