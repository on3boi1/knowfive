const actionControls='[data-act="submit-opening"],[data-act="offer-clue"],[data-act="counter-clue"],[data-act="sell"],[data-form="sell"]';
export function dismissExpiredAction(previous:string|undefined,next:string,dialog:Pick<HTMLDialogElement,'open'|'querySelector'|'close'>|null){
 if(previous!==next&&dialog?.open&&dialog.querySelector(actionControls))dialog.close();
}
