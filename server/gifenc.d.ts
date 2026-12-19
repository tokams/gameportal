declare module 'gifenc' {
  const gifenc: {
    GIFEncoder(options:{auto:boolean}): {
      writeHeader():void;
      writeFrame(indices:Uint8Array,width:number,height:number,options:{
        first:boolean; palette?:number[][]; repeat:number; delay:number; transparent:boolean;
      }):void;
      finish():void;
      bytesView():Uint8Array;
      reset():void;
    };
  };
  export default gifenc;
}

declare module 'lz4js' {
  export function decompressFrame(input:Uint8Array,output:Uint8Array):number;
}
