(function registerFrontierBeastArt(root) {
  "use strict";

  const matrix = (name, width, height, source) => {
    let lines = source.replace(/\r/g, "").split("\n");
    if (lines[0] === "") lines.shift();
    if (lines.at(-1)?.trim() === "") lines.pop();

    const populated = lines.filter((line) => line.trim().length);
    const indent = populated.length
      ? Math.min(...populated.map((line) => line.match(/^\s*/)[0].length))
      : 0;

    lines = lines.map((line) => line.slice(indent).replace(/\s+$/, ""));
    if (lines.length > height) {
      throw new Error(`${name} expected at most ${height} authored rows, received ${lines.length}.`);
    }
    while (lines.length < height) lines.push("");

    return lines.map((line, row) => {
      let normalized = line;
      if (normalized.length > width) {
        const overflow = normalized.length - width;
        const transparentLead = normalized.match(/^\s*/)[0].length;
        normalized = normalized.slice(Math.min(overflow, transparentLead));
      }
      if (normalized.length > width) {
        throw new Error(`${name} row ${row + 1} is ${normalized.length} columns; maximum is ${width}: ${normalized}`);
      }
      return normalized.padEnd(width, " ").replace(/ /g, ".");
    });
  };

  const beasts = {
    "Moss Wolf": {
      scale: 3,
      facing: "left",
      dimensions: { width: 40, height: 28 },
      anchor: { x: 19, y: 27 },
      palette: {
        K: "#17131b",
        S: "#29242d",
        B: "#423b42",
        F: "#655a57",
        H: "#97877a",
        D: "#203328",
        G: "#31513a",
        M: "#4f7548",
        L: "#7f9859",
        E: "#f2ce67",
        N: "#110f16",
        R: "#682f3b",
        T: "#ddd5b9",
        A: "#a26c43"
      },
      frames: {
        idle: matrix("Moss Wolf idle", 40, 28, String.raw`
                                              
                                         L    
                                        LML   
                                       LMMMK  
                      KKKKKKKKGGGGGMMMMLK    
                  KKKKSSBBBBGGMMMMMMMLKK     
             KKKKSSBBFFFHGGGMMMMMMLKKK      
          KKKSSBBFHHFFGGGMMMMLLKK   K       
        KSNSSBFFFEHFFGGGMMLKK                 
       KNNKSSBFFFHFFGGGMMMK                  
      KNNNSSBFFFRHFGGMMMMLK                  
      KNNSSBBFRRRHFGGMMMMLK                  
       KKSBBFFTTTHFGGMMMMLKK                 
         KSSBFFFHFGGMMMMMMLKK                
          KKKBBBFGGMMMBBGGMLK                
             KSSBBBBBBBBGGGLK                
             KSBFFBBBBSSBBGK                 
             KSBHFBBKSSKBBGK                 
             KSBHFK KSSKBBGK                 
             KSBHFK KSSKBBGK                 
             KSSFFK KSSKBBK                  
             KSSSK  KSSKBBK                  
             KSSK   KSSKBBK                  
             KKK    KSSKBBK                  
                    KSSKSSK                  
                    KKKKSSK                  
                        KKK                  
                                             `),
        threat: matrix("Moss Wolf threat", 40, 28, String.raw`
                                      LK     
                                     LMLK    
                                KKKLLMMMK    
                           KKKKGMMMMMMMLK    
                     KKKKSSBBGGMMMMMLLKK     
                 KKKSSBBBBFFGGGMMMLKK        
            KKKKSSBBFFHHFFGGMMMMLK          
       KK  KSSSBBFFFHFFGGGMMMMLKK           
      KNNKKSBBFFFEHFFGGGMMMMLK              
     KNNNNSSBFFFRHFFGGGMMMLK                
    KNNNSSBBFRRRRHFGGMMMMMLK                
    KNNSBBFRRKKRRHFGGMMMMMLK                
     KSSBFRKTTTKRHFGGMMMMMMK                
      KKBFRRTTTTRHFGGMMBBGMK                
        KBBFRRRFHFGGMMBBBBGK                
          KBBBFFGGGMMBBBBBGK                
          KSSBBBBBBBBKSSBBGK                
          KSBHFFBBBK KSKBBGK                
          KSBHFFBK   KSKBBGK                
          KSSFFBK    KSKBBK                 
          KSSSBK     KSKBBK                 
          KSSK       KSKBBK                 
          KKK        KSKSSK                 
                     KSKSSK                 
                     KKKSSK                 
                       KKK                  
                                            
                                            `)
      }
    },

    "Crypt Spider": {
      scale: 3,
      facing: "left",
      dimensions: { width: 40, height: 28 },
      anchor: { x: 20, y: 26 },
      palette: {
        K: "#140f1c",
        S: "#29213a",
        D: "#3c2d51",
        C: "#59406b",
        H: "#8b6a91",
        B: "#39272f",
        G: "#624044",
        L: "#9a6256",
        E: "#f2b84f",
        R: "#9d3048",
        T: "#ded4bd",
        V: "#7dbb83",
        W: "#a99caf"
      },
      frames: {
        idle: matrix("Crypt Spider idle", 40, 28, String.raw`
                                             
                    K                 K      
                   KDK               KDK     
             K    KDDK       K      KDDK    
            KCK  KCDDK      KCK    KCDDK    
             KCKKCDDK        KCK  KCDDK     
              KCCDDK          KCKKCDDK      
         K     KCDK      KKKKKKCCCDK        
        KDK     KKK   KKKSSSDDDCCKK         
       KCDK       KKKSSDDCCCCCCDDDK         
        KCDK    KKSSDDCCHHCCCCCCDK          
         KCDKKKSSDDCCHCCBBBBGCCCDK          
          KKSSDDDCCCEECEBBGLLGBCCK          
       KKKSSDDCCCEEEEEEBGLLLLGBCCK          
     KKDDDDCCCKKEEKKKKBGLGLLLGBCK           
   KKCDDDCCKK  KRRTRRKBGLLLGLGBCK           
  KCCDDCKK     KRTTTRKBGGGGGGBCK            
 KCDCKK         KRVVRKBBGGGBBCK             
 KKK             KVVK KBBBBBCK              
                  KK   KCCCCK                
        KKKK          KKDCKKKK               
      KKDCCDKK       KCDDKKCCDKK             
    KKCDKKKCDDK     KCDDK   KCDDK            
   KCDKK   KKCDK   KCDK      KKCDK           
   KKK       KKK   KKK         KKK           
                                             
                                             
                                             `),
        threat: matrix("Crypt Spider threat", 40, 28, String.raw`
       K                              K      
      KDK                            KDK     
     KCDK       K           K      KCDK     
      KCDK     KDK         KDK    KCDK      
       KCDK   KCDK         KCDK  KCDK       
        KCDK KCDK           KCDKKCDK        
         KCDKCDK     KKKKK   KCDCCK         
          KCCCK   KKKSSSDDKKKKCCDK          
           KKK  KKSSDDCCCDDSSDKK            
             KKSSDDCCHHHCCCDDSSKK           
           KKSDDCCCHEEEHCCCCDDSK            
          KSDDCCCEEEEEECBGGCCDSK            
         KSDCCCKEEEEEEEKGLLGBCCK            
        KSDCCK KEEKKKEEKBGLGBCCK            
        KDCCK  KRRTRTRRKBGGGBCCK            
         KCK   KRTTTTTRKBBGBBCK             
          K    KRTVVTRK KBBBCK              
                KVVVVK   KCCK               
            KKK  KVVK  KKKKK                
       KKKKKCDDKK KK KKDDCCKKKKK            
    KKKDCCCDKKKCDDKKCDDKKKDCCCDKKK          
   KCDDDKKK    KKCDCCDKK    KKKDDCK         
  KCDKK          KCDDK         KKKCDK        
 KKK               KK             KKK        
                                             
                                             
                                             
                                             `)
      }
    },

    "Wyvern Whelp": {
      scale: 3,
      facing: "left",
      dimensions: { width: 44, height: 32 },
      anchor: { x: 21, y: 31 },
      palette: {
        K: "#15121c",
        S: "#282536",
        D: "#3d3b52",
        B: "#54546b",
        H: "#85849a",
        P: "#313b45",
        C: "#48606a",
        L: "#71909a",
        W: "#a7bec0",
        E: "#efc65c",
        R: "#7a3044",
        T: "#ded7bc",
        A: "#9b5a43",
        M: "#4d2d58",
        V: "#76547e",
        N: "#0b1018"
      },
      frames: {
        idle: matrix("Wyvern Whelp idle", 44, 32, String.raw`
                                                 
                          K                      
                         KBK                     
                        KHBK                     
                   K   KHHBK                     
                  KDK KHBBDK                     
             K   KDDKKBBBDK                     
            KHK KBDDDBBBDK                      
             KHKBDDDDBBDK         K             
              KHBDSSDBBDK        KCK            
          KKKKKHBDSSDBBK        KCLK            
      KKKKSSDBBHHDDDBBK        KCLCK            
    KKNNKSSDBBBDDDBBKK       KKCLCK             
   KNNNNKSDDDBBBBBK       KKKCCCK               
  KNNNEKSDDBBBCCCK    KKKKCCCK                  
 KNNNRRKDDBBCCLCCKKKKKCCCCCK                    
  KNNRTTKDBBCCCLLCCCCCCCLCCK                    
   KKRRRKDBBCCCCLLLLLLLCCCK                     
     KKKKDBBCCCLLWLLLCCCK             KK       
        KSDDBCCCCCCCCCCK              KCK       
        KSSDDDBBCCCKKK              KKCCK       
        KSSSSDDDBBK               KKKCCCK       
         KKSSSDBBK            KKKKCCCCK         
           KKKBBBK       KKKKKCCCCCCKK          
              KBBK KKKKKKCCCCCCKKK             
              KBBKKCCCCCCCCKKKK                 
              KBDKKCCCKKKKK                     
              KDDK KKK                          
              KDK                               
              KKK                               
                                                
                                                `),
        threat: matrix("Wyvern Whelp threat", 44, 32, String.raw`
                           K                     
                      K   KBK                    
                     KBK KHBK                    
                K   KHBDKHHBK                   
               KHK KHBBDHHBBK                   
          K   KHBDKHBBDDDBBK                    
         KHK KHBBDDBDDSSDBK             K       
          KHKHBDDDBDDSSDBK             KCK      
           KHBDDDDBDDDDBBK            KCLCK     
      KKKKKHBDDSSDDDBBKK             KCLCK      
   KKKSSDBBHHDDSSDBBK            KKKCLCK       
 KKNNKSDDBBHBDDDDBK          KKKKCCCCK         
KNNNNKSDDDBBBBBBK        KKKKCCCLCCK           
KNNNEKSDDBBBCCCK    KKKKKCCCCCLLCK             
KNNNRRKDDBBCCLCCKKKKCCCCCCCLLCCK               
 KNNRRRKDBBCCCLLCCCCCCCCLLLLCCK                 
  KNRKTTKBBCCCLLLWWLLLLLLCCCK                   
  KRRRTTKBBCCCLLWWLLLLLCCCCK                    
   KRRRKDBBCCCCLLLLCCCCCCCK            K        
    KKKKDBBCCCCCCCCCCKKKK            KCK        
       KSDDDBBCCCCKKK              KKCCK        
       KSSDDDBBBBK             KKKKCCCK         
        KSSSSDBBK          KKKKCCCCCCK          
         KKSSBBBK     KKKKKCCCCCCCKKK           
           KKBBBK KKKKCCCCCCCCKKKK              
             KBBKKCCCCCCCKKKK                   
             KBDKCCCKKKKK                       
             KDDKKKK                            
             KDK                                
             KKK                                
                                                
                                                `)
      }
    },

    "Wyvern Guardian": {
      scale: 3,
      facing: "left",
      dimensions: { width: 44, height: 38 },
      anchor: { x: 23, y: 37 },
      palette: {
        K: "#110f18",
        S: "#252334",
        D: "#39384e",
        B: "#51536a",
        H: "#7c8195",
        I: "#a8aeb8",
        P: "#2a3540",
        C: "#3d5662",
        L: "#61818c",
        W: "#93aeb1",
        E: "#f3c74e",
        R: "#7e2d42",
        T: "#ddd3b2",
        A: "#9b5542",
        V: "#704a76",
        N: "#090e15"
      },
      frames: {
        idle: matrix("Wyvern Guardian idle", 44, 38, String.raw`
                                                   
                               K                   
                              KIK                  
                         K   KIIK                  
                        KHK KIHIK                  
                   K   KHIKIHBBK                  
                  KBK KHIHHBBBK                   
             K   KHBDKHHBBBDDK                   
            KHK KHBBDHBBBDDDDK                   
       K   KHBDKHBBDDBBBDDSSDK                   
      KHK KHBBDHBDDDBBDDDSSDK              K     
       KHKHBBDDDBDDSSDDDDDBK             KCK    
        KHBDDDBBDDSSSSDDDBBK              KCLK   
    KKKKHBDDSSBBDDSSDDDBBKK              KCLLK   
 KKKSSDBHHDDSSBBDDDDDBBK             KKKCLLCK  
KNNNKSDDBHHBDDDDBBBBBK            KKKCCCLLCK  
NNNNNKSDDDBBBBBBBCCCK          KKKKCCCCCLLCK   
NNNEEKSDDBBBCCCCLLCCKKKKKKKKKKCCCCCCCLLLCCK   
NNNRRKDDBBCCCLLLLCCCCCCCCCCCCCCCCCLLLLLCCK     
KNNRRRKDBBCCCLLWWLLLLLLLLLLLLLLLLLWLCCCK       
 KNRKTTKBBCCCLLWWWLLLLLLLLLLLLLLLLLCCK         
 KRRRTTKBBCCCLLLWWLLLCCCCCCCCCCCCCCCK          
  KRRRKDBBCCCCLLLLCCCCCCCCCCCCCCKKKK            
   KKKKDBBCCCCCCCCCCCCCCCKKKKKKK                
      KSDDDBBBCCCCCCCCKKKK             K        
      KSSDDDDDBBBCCKKK              KKKCK       
       KSSSSDDDBBBK             KKKKCCCCK       
        KKSSSDDBBK          KKKKCCCCCCCCK       
          KKKDBBBK      KKKKCCCCCCCCCKKK        
            KBBHBK KKKKKCCCCCCCCCKKKK           
            KBBBDKKCCCCCCCCCCKKKK               
            KBDDDBCCCCCCKKKKK                   
            KDDDDKCCKKKK                       
            KSSDDKKK                           
            KSSDK                              
            KKKK                               
                                               
                                               `),
        threat: matrix("Wyvern Guardian threat", 44, 38, String.raw`
                             K                     
                        K   KIK                    
                   K   KIK KIIK                   
                  KHK KIHIKIHIK                   
             K   KHIKIHBBIHHBK                   
            KIK KHIHHBBBHBBBK                    
       K   KHBDKHHBBBBDHBDDK                     
      KHK KHBBDHBBBDDDBDDSSK                     
 K   KHBDKHBBDDBBDDSSDDSSSK               K      
KHK KHBBDHBDDSSBDDSSSSDDDK               KCK     
 KHKHBDDDBDDSSSSDDSSDDDDBK              KCLCK    
  KHBDDSSBDDSSSSDDDDBBBKK              KCLLCK    
KKKHBDDSSBBDDSSDDDBBBK              KKKCLLCK    
KSSDBHHDDSSBBDDDDDBBK            KKKCCCCLLK     
NNKSDDBHHBDDDDBBBBBK         KKKKCCCCCCLLCK     
NNNNKSDDDBBBBBBCCCK     KKKKKCCCCCCCCLLLCK      
NNNEKSDDBBBCCCCLLCCKKKKCCCCCCCCCCCCLLLLCCK      
NNNRRKDDBBCCCLLLLCCCCCCCCCCCCCCLLLLLLLCCK       
NNNRRRKBBCCCLLLWWLLLLLLLLLLLLLLLLLLLLCCK        
KNNRRRKBBCCCLLWWWWLLLLLLLLLLLLLLLLLCCCK         
KNRKTTKBBCCCLLLWWWLLLLLLCCCCCCCCCCCCK           
KRRRTTKBBCCCLLLLLLCCCCCCCCCCCCCCKKKK            
 KRTTTKBBCCCCLLCCCCCCCCCCCCCCKKK                 
  KRRKDBBCCCCCCCCCCCCCCCKKKKK                    
   KKKSDDDBBBCCCCCCCCKKK              K          
     KSSDDDDDBBBCCKKK             KKKCCK         
      KSSSSDDDBBBK           KKKKKCCCCCK         
       KKSSSDDBBK       KKKKKCCCCCCCCCCK         
         KKKDBBBK  KKKKKCCCCCCCCCCCKKK           
           KBBHBKKKCCCCCCCCCCCCKKKK              
           KBBBDKCCCCCCCCCCKKKK                  
           KBDDDBCCCCCCKKKK                      
           KDDDDKCCKKKK                          
           KSSDDKKK                              
           KSSDK                                 
           KKKK                                  
                                                 
                                                 `)
      }
    }
  };

  for (const [name, sprite] of Object.entries(beasts)) {
    const paletteKeys = new Set(Object.keys(sprite.palette));
    for (const [frameName, rows] of Object.entries(sprite.frames)) {
      for (const [rowIndex, row] of rows.entries()) {
        if (row.length !== sprite.dimensions.width) {
          throw new Error(`${name} ${frameName} row ${rowIndex + 1} has inconsistent width.`);
        }
        for (const pixel of row) {
          if (pixel !== "." && !paletteKeys.has(pixel)) {
            throw new Error(`${name} ${frameName} uses unknown palette key ${pixel}.`);
          }
        }
      }
    }
  }

  root.FRONTIER_ENEMY_ART = Object.assign(root.FRONTIER_ENEMY_ART || {}, beasts);
})(globalThis);
