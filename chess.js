// chess.js - Full Legal Chess Engine + Minimax AI + Multiplayer Mode
// ---------------------------------------------------------------
// Features:
// ✔ Full legal move validation
// ✔ Minimax AI (depth 3)
// ✔ Castling, En Passant, Promotion
// ✔ Check / Checkmate / Stalemate
// ✔ No king capture allowed
// ✔ Local 2-player & Computer modes
// ---------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {

    // DOM elements
    const boardElm = document.getElementById('chess-board');
    const turnIndicator = document.getElementById('turn-indicator');
    const gameStatus = document.getElementById('game-status');
    const capturedWhiteElm = document.getElementById('captured-white');
    const capturedBlackElm = document.getElementById('captured-black');
    const moveHistoryElm = document.getElementById('move-history');
    const newGameBtn = document.getElementById('new-game');
    const undoBtn = document.getElementById('undo-move');

    // GAME MODE
    // "human" → multiplayer on same device
    // "computer" → white = human, black = AI
    let gameMode = "human";

    // Pieces
    const PIECES = {
        WHITE: {
            PAWN: 'white-pawn',
            ROOK: 'white-rook',
            KNIGHT: 'white-knight',
            BISHOP: 'white-bishop',
            QUEEN: 'white-queen',
            KING: 'white-king'
        },
        BLACK: {
            PAWN: 'black-pawn',
            ROOK: 'black-rook',
            KNIGHT: 'black-knight',
            BISHOP: 'black-bishop',
            QUEEN: 'black-queen',
            KING: 'black-king'
        }
    };

    // INITIAL BOARD
    const initialBoard = [
        [PIECES.BLACK.ROOK, PIECES.BLACK.KNIGHT, PIECES.BLACK.BISHOP, PIECES.BLACK.QUEEN, PIECES.BLACK.KING, PIECES.BLACK.BISHOP, PIECES.BLACK.KNIGHT, PIECES.BLACK.ROOK],
        [PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        [PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN],
        [PIECES.WHITE.ROOK, PIECES.WHITE.KNIGHT, PIECES.WHITE.BISHOP, PIECES.WHITE.QUEEN, PIECES.WHITE.KING, PIECES.WHITE.BISHOP, PIECES.WHITE.KNIGHT, PIECES.WHITE.ROOK]
    ];

    // GAME STATE
    let boardState = JSON.parse(JSON.stringify(initialBoard));
    let currentPlayer = "white";
    let gameActive = true;
    let selectedSquare = null;

    let moveHistoryList = [];
    let moveCount = 0;

    const undoStack = [];

    let castlingRights = { wK: true, wQ: true, bK: true, bQ: true };
    let enPassantTarget = null;

    let kingPositions = {
        white: { row: 7, col: 4 },
        black: { row: 0, col: 4 }
    };

    let capturedPieces = { white: [], black: [] };
    /* ===== TIMER SYSTEM (classic clocks) ===== */

// Time storage (milliseconds)
let whiteTimeMs = 0;
let blackTimeMs = 0;
let timerEnabled = false;     // whether a clock is active this game
let timerStarted = false;     // whether first move triggered timer
let activeClock = null;       // "white" or "black" - the one currently counting down
let timerIntervalId = null;
let lastTick = 0;
let selectedTimeMinutes = 10; // default if user chooses not to specify

// Helpers
function msToClock(ms) {
  if (ms < 0) ms = 0;
  const totalSeconds = Math.floor(ms / 1000);
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2,'0');
  const ss = String(totalSeconds % 60).padStart(2,'0');
  return `${mm}:${ss}`;
}

function updateClockDisplays() {
  const bt = document.getElementById('black-time');
  const wt = document.getElementById('white-time');
  if (bt) bt.textContent = msToClock(blackTimeMs);
  if (wt) wt.textContent = msToClock(whiteTimeMs);
}

function showOrHideClocks() {
  const blackClock = document.getElementById('black-clock');
  const whiteClock = document.getElementById('white-clock');
  if (!blackClock || !whiteClock) return;
  if (timerEnabled) {
    blackClock.classList.remove('hidden');
    whiteClock.classList.remove('hidden');
  } else {
    blackClock.classList.add('hidden');
    whiteClock.classList.add('hidden');
  }
}

// Accurate ticking using elapsed time
function startTimerInterval() {
  if (!timerEnabled) return;
  stopTimerInterval();
  lastTick = Date.now();
  timerIntervalId = setInterval(() => {
    const now = Date.now();
    const delta = now - lastTick;
    lastTick = now;
    if (!timerStarted || !activeClock) return;
    if (activeClock === 'white') {
      whiteTimeMs -= delta;
      if (whiteTimeMs <= 0) {
        whiteTimeMs = 0;
        updateClockDisplays();
        handleTimeExpired();
        return;
      }
    } else {
      blackTimeMs -= delta;
      if (blackTimeMs <= 0) {
        blackTimeMs = 0;
        updateClockDisplays();
        handleTimeExpired();
        return;
      }
    }
    updateClockDisplays();
  }, 200);
}

function stopTimerInterval() {
  if (timerIntervalId) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
}

function handleTimeExpired() {
  // Stop clocks & end game as DRAW per your chosen rule
  stopTimerInterval();
  timerStarted = false;
  gameActive = false;
  gameStatus.textContent = "Time expired — Draw";
  // Prevent further moves
  // (anything else UI-wise you want can be added here)
}

function enableTimerWithMinutes(minutes) {
  if (!minutes || minutes <= 0) {
    timerEnabled = false;
    showOrHideClocks();
    stopTimerInterval();
    return;
  }
  selectedTimeMinutes = minutes;
  whiteTimeMs = blackTimeMs = minutes * 60 * 1000;
  timerEnabled = true;
  timerStarted = false;
  activeClock = null;
  updateClockDisplays();
  showOrHideClocks();
  stopTimerInterval(); // start only on first move
}

// Call this when turns switch (sideToMove is the color about to move)
function switchActiveClock(sideToMove) {
  if (!timerEnabled) return;
  activeClock = sideToMove;
  timerStarted = true;
  // restart accurate interval
  startTimerInterval();
}


    // Utility functions
    const validCoord = (r,c) => r>=0 && r<8 && c>=0 && c<8;
    const isEmpty = cell => !cell || cell === "";
    const isWhitePiece = p => p && p.startsWith("white-");
    const isBlackPiece = p => p && p.startsWith("black-");
    const pieceColor = p => p ? (p.startsWith("white") ? "white" : "black") : null;

    function cloneBoard(brd) { return brd.map(r=>r.slice()); }

    function squareToAlg(r,c) {
        return String.fromCharCode(97+c) + (8-r);
    }

    // Board rendering
    function createBoard() {
        boardElm.innerHTML = "";

        for (let r=0;r<8;r++) {
            for (let c=0;c<8;c++) {
                const div = document.createElement('div');
                div.className = `square ${(r+c)%2===0?'white':'black'}`;
                div.dataset.row = r;
                div.dataset.col = c;

                const piece = boardState[r][c];
                if (piece) {
                    const p = document.createElement('div');
                    p.className = `chess-piece ${piece}`;
                    div.appendChild(p);

                    div.dataset.piece = piece;
                    div.dataset.color = pieceColor(piece);
                }

                div.addEventListener("click", onSquareClick);
                boardElm.appendChild(div);
            }
        }
    }

    function clearHighlights() {
        document.querySelectorAll('.square').forEach(sq=>{
            sq.classList.remove("selected","valid-move","capture-move","castle-move","ep-move");
        });
    }

    // Attack & Check Logic
    function isSquareAttacked(board, tr, tc, attackerColor) {
        // PAWN ATTACK
        const pawnDir = attackerColor === "white" ? -1 : 1;
        for (let dc of [-1,1]) {
            const r = tr + pawnDir;
            const c = tc + dc;
            if (validCoord(r,c)) {
                const p = board[r][c];
                if (p && pieceColor(p)===attackerColor && p.includes("pawn")) return true;
            }
        }

        // KNIGHT
        const knightMoves = [
            [-2,-1],[-2,1],[-1,-2],[-1,2],
            [1,-2],[1,2],[2,-1],[2,1]
        ];
        for (let [dr,dc] of knightMoves) {
            const r = tr+dr, c = tc+dc;
            if (!validCoord(r,c)) continue;
            const p = board[r][c];
            if (p && pieceColor(p)===attackerColor && p.includes("knight")) return true;
        }

        // BISHOP / QUEEN (diagonals)
        const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
        for (let [dr,dc] of diag) {
            let r=tr+dr, c=tc+dc;
            while (validCoord(r,c)) {
                const p = board[r][c];
                if (p) {
                    if (pieceColor(p)===attackerColor && (p.includes("bishop")||p.includes("queen")))
                        return true;
                    break;
                }
                r+=dr; c+=dc;
            }
        }

        // ROOK / QUEEN (straight)
        const straight=[[1,0],[-1,0],[0,1],[0,-1]];
        for (let [dr,dc] of straight) {
            let r=tr+dr, c=tc+dc;
            while (validCoord(r,c)) {
                const p = board[r][c];
                if (p) {
                    if (pieceColor(p)===attackerColor && (p.includes("rook")||p.includes("queen")))
                        return true;
                    break;
                }
                r+=dr; c+=dc;
            }
        }

        // KING ADJACENT
        for (let dr=-1;dr<=1;dr++) {
            for (let dc=-1;dc<=1;dc++) {
                if (dr===0 && dc===0) continue;
                const r=tr+dr, c=tc+dc;
                if (validCoord(r,c)) {
                    const p = board[r][c];
                    if (p && pieceColor(p)===attackerColor && p.includes("king")) return true;
                }
            }
        }

        return false;
    }

    function findKing(board,color) {
        for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
            const p = board[r][c];
            if (!p) continue;
            if (pieceColor(p)===color && p.includes("king"))
                return [r,c];
        }
        return null;
    }

    function isInCheck(board,color) {
        const kp = findKing(board,color);
        if (!kp) return true;
        const attacker = color==="white" ? "black":"white";
        return isSquareAttacked(board,kp[0],kp[1],attacker);
    }

    // -------------------------
    // PSEUDO LEGAL MOVE GENERATOR
    // -------------------------

    function generatePseudoLegalMoves(board,r,c) {
        const piece = board[r][c];
        if (!piece) return [];
        const color = pieceColor(piece);
        const enemy = color==="white"?"black":"white";
        const moves = [];

        // ---- PREVENT KING CAPTURE ----
        function noKingCapture(r,c) {
            const dest = board[r][c];
            return !(dest && dest.includes("king"));
        }

        // ---------------------------
        // PAWN MOVEMENT
        // ---------------------------
        if (piece.includes("pawn")) {
            const dir = color==="white"? -1 : 1;
            const startRow = color==="white"? 6 : 1;
            const promoteRow = color==="white"? 0 : 7;

            // Forward move
            const rf = r+dir;

            if (validCoord(rf,c) && isEmpty(board[rf][c])) {
                if (rf===promoteRow) {
                    // Promotion
                    for (let pr of ['q','r','b','n']) {
                        if (noKingCapture(rf,c))
                            moves.push({from:[r,c], to:[rf,c], type:"promotion", promotion:pr});
                    }
                } else {
                    if (noKingCapture(rf,c))
                        moves.push({from:[r,c], to:[rf,c], type:"move"});
                }

                // Double move
                const rf2 = r + 2*dir;
                if (r===startRow && validCoord(rf2,c) && isEmpty(board[rf2][c])) {
                    if (noKingCapture(rf2,c))
                        moves.push({from:[r,c], to:[rf2,c], type:"double"});
                }
            }

            // Captures
            for (let dc of [-1,1]) {
                const rc = r+dir, cc = c+dc;
                if (!validCoord(rc,cc)) continue;
                const dest = board[rc][cc];
                if (dest && pieceColor(dest)===enemy) {
                    if (dest.includes("king")) continue;
                    if (rc===promoteRow) {
                        for (let pr of ['q','r','b','n']) {
                            moves.push({
                                from:[r,c], to:[rc,cc],
                                type:"promotion",
                                promotion:pr,
                                captured:dest
                            });
                        }
                    } else {
                        moves.push({
                            from:[r,c], to:[rc,cc],
                            type:"capture",
                            captured:dest
                        });
                    }
                }
            }

            // En Passant
            if (enPassantTarget) {
                if (Math.abs(enPassantTarget.col - c) === 1 && enPassantTarget.row === r+dir) {

                    const capR = r;
                    const capC = enPassantTarget.col;

                    const mustBePawn = board[capR][capC];
                    if (mustBePawn && pieceColor(mustBePawn)===enemy && mustBePawn.includes("pawn")) {

                        const toR = r+dir, toC = capC;
                        if (noKingCapture(toR,toC)) {
                            moves.push({
                                from:[r,c], to:[toR,toC],
                                type:"ep",
                                captured:mustBePawn,
                                epCapturedPos:[capR,capC]
                            });
                        }
                    }
                }
            }
        }

        // ---------------------------
        // KNIGHT
        // ---------------------------
        if (piece.includes("knight")) {
            const steps=[
                [-2,-1],[-2,1],[-1,-2],[-1,2],
                [1,-2],[1,2],[2,-1],[2,1]
            ];
            for (let [dr,dc] of steps) {
                const nr=r+dr, nc=c+dc;
                if (!validCoord(nr,nc)) continue;
                if (!noKingCapture(nr,nc)) continue;
                const dest = board[nr][nc];
                if (dest) {
                    if (pieceColor(dest)!==color)
                        moves.push({from:[r,c], to:[nr,nc], type:"capture", captured:dest});
                } else {
                    moves.push({from:[r,c], to:[nr,nc], type:"move"});
                }
            }
        }

        // ---------------------------
        // BISHOP / ROOK / QUEEN
        // ---------------------------
        if (piece.includes("bishop")||piece.includes("rook")||piece.includes("queen")) {

            const dirs = [];

            if (piece.includes("bishop"))
                dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);

            if (piece.includes("rook"))
                dirs.push([-1,0],[1,0],[0,-1],[0,1]);

            if (piece.includes("queen"))
                dirs.push([-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]);

            for (let [dr,dc] of dirs) {
                let nr=r+dr, nc=c+dc;
                while (validCoord(nr,nc)) {
                    if (!noKingCapture(nr,nc)) break;

                    const dest = board[nr][nc];

                    if (dest) {
                        if (pieceColor(dest)!==color)
                            moves.push({from:[r,c], to:[nr,nc], type:"capture", captured:dest});
                        break;
                    } else {
                        moves.push({from:[r,c], to:[nr,nc], type:"move"});
                    }

                    nr+=dr; nc+=dc;
                }
            }
        }

        // ---------------------------
        // KING (includes castling)
        // ---------------------------
        if (piece.includes("king")) {
            const steps=[
                [-1,-1],[-1,0],[-1,1],
                [0,-1],[0,1],
                [1,-1],[1,0],[1,1]
            ];
            for (let [dr,dc] of steps) {
                const nr=r+dr, nc=c+dc;
                if (!validCoord(nr,nc)) continue;
                if (!noKingCapture(nr,nc)) continue;

                const dest = board[nr][nc];
                if (dest) {
                    if (pieceColor(dest)!==color)
                        moves.push({from:[r,c], to:[nr,nc], type:"capture", captured:dest});
                } else {
                    moves.push({from:[r,c], to:[nr,nc], type:"move"});
                }
            }

            // CASTLING (pseudo)
            if (color==="white") {
                // King-side
                if (castlingRights.wK && !board[7][5] && !board[7][6] && board[7][7]===PIECES.WHITE.ROOK) {
                    moves.push({from:[r,c], to:[7,6], type:"castle", castleSide:"K"});
                }
                // Queen-side
                if (castlingRights.wQ && !board[7][3] && !board[7][2] && board[7][0]===PIECES.WHITE.ROOK) {
                    moves.push({from:[r,c], to:[7,2], type:"castle", castleSide:"Q"});
                }
            } else {
                // King-side
                if (castlingRights.bK && !board[0][5] && !board[0][6] && board[0][7]===PIECES.BLACK.ROOK) {
                    moves.push({from:[r,c], to:[0,6], type:"castle", castleSide:"K"});
                }
                // Queen-side
                if (castlingRights.bQ && !board[0][3] && !board[0][2] && board[0][0]===PIECES.BLACK.ROOK) {
                    moves.push({from:[r,c], to:[0,2], type:"castle", castleSide:"Q"});
                }
            }
        }

        return moves;
    }

    // LEGAL MOVE FILTER (removes moves that put own king in check)
    function generateLegalMovesForPiece(board, r, c) {
        const piece = board[r][c];
        if (!piece) return [];
        const color = pieceColor(piece);

        const pseudo = generatePseudoLegalMoves(board, r, c);
        const legal = [];

        for (let mv of pseudo) {
            const testBoard = cloneBoard(board);
            const result = applyMoveOnBoard(testBoard, mv, color, false);
            const newKingPos = piece.includes("king") ? mv.to : findKing(testBoard, color);

            if (!newKingPos) continue;

            const inCheck = isSquareAttacked(
                testBoard,
                newKingPos[0], newKingPos[1],
                color === "white" ? "black" : "white"
            );

            if (!inCheck) legal.push(mv);
        }
        return legal;
    }

    function generateAllLegalMoves(board, color) {
        const result = [];
        for (let r=0;r<8;r++)
            for (let c=0;c<8;c++) {
                const p = board[r][c];
                if (p && pieceColor(p)===color) {
                    result.push(...generateLegalMovesForPiece(board, r, c));
                }
            }
        return result;
    }

    // APPLY MOVE (used for simulation + real play)
    function applyMoveOnBoard(board, mv, color, applyReal = false) {
        const [fr, fc] = mv.from;
        const [tr, tc] = mv.to;
        const piece = board[fr][fc];
        let captured = null;

        if (mv.type === "ep") {
            const [capR, capC] = mv.epCapturedPos;
            captured = board[capR][capC];
            board[capR][capC] = "";
            board[fr][fc] = "";
            board[tr][tc] = piece;
        }
        else if (mv.type === "castle") {
            board[fr][fc] = "";
            board[tr][tc] = piece;

            if (color === "white") {
                if (mv.castleSide === "K") {
                    board[7][7] = "";
                    board[7][5] = PIECES.WHITE.ROOK;
                } else {
                    board[7][0] = "";
                    board[7][3] = PIECES.WHITE.ROOK;
                }
            } else {
                if (mv.castleSide === "K") {
                    board[0][7] = "";
                    board[0][5] = PIECES.BLACK.ROOK;
                } else {
                    board[0][0] = "";
                    board[0][3] = PIECES.BLACK.ROOK;
                }
            }
        }
        else {
            // Normal or capture or promotion
            captured = board[tr][tc] || null;
            board[fr][fc] = "";
            board[tr][tc] = piece;

            if (mv.type === "promotion") {
                const isWhite = color === "white";
                const map = {
                    q: isWhite ? PIECES.WHITE.QUEEN : PIECES.BLACK.QUEEN,
                    r: isWhite ? PIECES.WHITE.ROOK  : PIECES.BLACK.ROOK,
                    b: isWhite ? PIECES.WHITE.BISHOP: PIECES.BLACK.BISHOP,
                    n: isWhite ? PIECES.WHITE.KNIGHT: PIECES.BLACK.KNIGHT
                };
                board[tr][tc] = map[mv.promotion];
            }
        }

        if (applyReal) {
            if (piece.includes("king")) {
                kingPositions[color] = { row: tr, col: tc };
                if (color === "white") castlingRights.wK = castlingRights.wQ = false;
                else castlingRights.bK = castlingRights.bQ = false;
            }

            if (piece.includes("rook")) {
                if (color==="white") {
                    if (fr===7 && fc===7) castlingRights.wK = false;
                    if (fr===7 && fc===0) castlingRights.wQ = false;
                } else {
                    if (fr===0 && fc===7) castlingRights.bK = false;
                    if (fr===0 && fc===0) castlingRights.bQ = false;
                }
            }

            if (captured && captured.includes("rook")) {
                if (tr===7 && tc===7) castlingRights.wK = false;
                if (tr===7 && tc===0) castlingRights.wQ = false;
                if (tr===0 && tc===7) castlingRights.bK = false;
                if (tr===0 && tc===0) castlingRights.bQ = false;
            }

            if (mv.type === "double" && piece.includes("pawn")) {
                const dir = color === "white" ? -1 : 1;
                enPassantTarget = { row: fr + dir, col: fc };
            } else {
                enPassantTarget = null;
            }
        }

        return { board, captured };
    }

    // GAME ENDING CHECKS
    function hasAnyLegalMove(color) {
        return generateAllLegalMoves(boardState, color).length > 0;
    }

    function isCheckmate(color) {
        return isInCheck(boardState, color) && !hasAnyLegalMove(color);
    }

    function isStalemate(color) {
        return !isInCheck(boardState, color) && !hasAnyLegalMove(color);
    }

    // -----------------------
    // ACTUAL GAME MOVE HANDLER
    // -----------------------
    function doMove(mv) {
        if (!gameActive) return false;
    
        // Save snapshot (including clock state) for undo
        const snapshot = {
            board: cloneBoard(boardState),
            castlingRights: { ...castlingRights },
            enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null,
            kingPositions: JSON.parse(JSON.stringify(kingPositions)),
            capturedPieces: { white: [...capturedPieces.white], black: [...capturedPieces.black] },
            currentPlayer,
            moveCount,
            moveHistoryList: JSON.parse(JSON.stringify(moveHistoryList)),
            // clock snapshot
            whiteTimeMs,
            blackTimeMs,
            timerEnabled,
            timerStarted,
            activeClock,
            selectedTimeMinutes
        };
        undoStack.push(snapshot);
    
        // Apply the move on the real board
        const result = applyMoveOnBoard(boardState, mv, currentPlayer, true);
    
        // If capture happened record it
        if (result.captured) {
            const capColor = pieceColor(result.captured);
            capturedPieces[capColor].push(result.captured);
            updateCapturedUI();
        }
    
        // Handle promotion prompt if any
        if (mv.type === "promotion") {
            const choice = (prompt("Promote to (Q/R/B/N):", "Q") || "Q")
                .trim().toUpperCase();
            const allowed = ["Q","R","B","N"];
            const finalChoice = allowed.includes(choice) ? choice : "Q";
    
            const map = {
                Q: currentPlayer==="white"? PIECES.WHITE.QUEEN : PIECES.BLACK.QUEEN,
                R: currentPlayer==="white"? PIECES.WHITE.ROOK  : PIECES.BLACK.ROOK,
                B: currentPlayer==="white"? PIECES.WHITE.BISHOP: PIECES.BLACK.BISHOP,
                N: currentPlayer==="white"? PIECES.WHITE.KNIGHT: PIECES.BLACK.KNIGHT
            };
            const [tr,tc] = mv.to;
            boardState[tr][tc] = map[finalChoice];
        }
    
        addHistoryEntry(mv, result.captured);
    
        // switch player
        currentPlayer = currentPlayer === "white" ? "black" : "white";
        turnIndicator.textContent = `${capitalize(currentPlayer)}'s Turn`;
    
        // Start timer on first move if needed (timer starts when white makes its first move)
        if (timerEnabled && !timerStarted) {
            // Timer starts now and activeClock becomes the side to move (after swapping above)
            // since white just moved (first move), the new currentPlayer is the side to move
            activeClock = currentPlayer;
            timerStarted = true;
            startTimerInterval();
        } else if (timerEnabled) {
            // Switch active clock to side to move (currentPlayer)
            activeClock = currentPlayer;
            // restart timer tick baseline
            lastTick = Date.now();
        }
    
        // Check game end conditions
        if (isInCheck(boardState, currentPlayer)) {
            if (isCheckmate(currentPlayer)) {
                gameStatus.textContent = `Checkmate! ${currentPlayer==="white"?"Black":"White"} wins!`;
                gameActive = false;
                stopTimerInterval();
            } else {
                gameStatus.textContent = `${capitalize(currentPlayer)} is in check!`;
            }
        } else {
            if (isStalemate(currentPlayer)) {
                gameStatus.textContent = `Stalemate! Draw.`;
                gameActive = false;
                stopTimerInterval();
            } else {
                gameStatus.textContent = `Game in progress`;
            }
        }
    
        createBoard();
    
        // If in computer mode and it's black's turn, trigger AI (small delay for UI)
        if (gameMode === "computer" && currentPlayer === "black" && gameActive) {
            setTimeout(() => aiMove(), 300);
        }
    
        return true;
    }
    

    // -------------------
    // UI Click Handler
    // -------------------
    function onSquareClick(e) {
        if (!gameActive) return;

        const sq = e.currentTarget;
        const r = Number(sq.dataset.row);
        const c = Number(sq.dataset.col);
        const piece = boardState[r][c];

        if (selectedSquare) {
            const sr = Number(selectedSquare.dataset.row);
            const sc = Number(selectedSquare.dataset.col);

            const legalMoves = generateLegalMovesForPiece(boardState, sr, sc);
            const match = legalMoves.find(m => m.to[0]===r && m.to[1]===c);

            if (match) doMove(match);

            clearHighlights();
            selectedSquare = null;
            return;
        }

        if (piece && pieceColor(piece)===currentPlayer) {
            selectSquare(r,c);
        }
    }

    function selectSquare(r,c) {
        clearHighlights();
        selectedSquare = document.querySelector(`.square[data-row="${r}"][data-col="${c}"]`);
        selectedSquare.classList.add("selected");

        const legalMoves = generateLegalMovesForPiece(boardState, r, c);
        for (let mv of legalMoves) {
            const [tr,tc] = mv.to;
            const sq = document.querySelector(`.square[data-row="${tr}"][data-col="${tc}"]`);
            sq.classList.add("valid-move");

            if (mv.type==="capture") sq.classList.add("capture-move");
            if (mv.type==="castle") sq.classList.add("castle-move");
            if (mv.type==="ep") sq.classList.add("ep-move");
        }
    }

    // -------------------------
    // MOVE HISTORY + CAPTURE UI
    // -------------------------
    function addHistoryEntry(mv, cap) {
        const fromAlg = squareToAlg(mv.from[0], mv.from[1]);
        const toAlg = squareToAlg(mv.to[0], mv.to[1]);

        let notation = `${fromAlg}-${toAlg}`;
        if (mv.type==="castle") notation = mv.castleSide==="K" ? "O-O" : "O-O-O";
        if (mv.type==="promotion") notation += `=${mv.promotion.toUpperCase()}`;
        if (cap) notation += "x";

        moveCount++;
        moveHistoryList.push({
            move: moveCount,
            notation
        });

        updateHistoryUI();
    }

    function updateHistoryUI() {
        moveHistoryElm.innerHTML = "";
        moveHistoryList.forEach(m => {
            const d = document.createElement("div");
            d.className="move";
            d.textContent = `${m.move}. ${m.notation}`;
            moveHistoryElm.appendChild(d);
        });
        moveHistoryElm.scrollTop = moveHistoryElm.scrollHeight;
    }

    function updateCapturedUI() {
        capturedWhiteElm.innerHTML = capturedPieces.white
            .map(p=>`<div class="chess-piece ${p}"></div>`).join("");
        capturedBlackElm.innerHTML = capturedPieces.black
            .map(p=>`<div class="chess-piece ${p}"></div>`).join("");
    }

    // -------------------------
    // UNDO, NEW GAME, HELPERS
    // -------------------------
    function undo() {
        if (undoStack.length === 0) return;
        const snap = undoStack.pop();
        boardState = cloneBoard(snap.board);
        castlingRights = { ...snap.castlingRights };
        enPassantTarget = snap.enPassantTarget ? { ...snap.enPassantTarget } : null;
        kingPositions = JSON.parse(JSON.stringify(snap.kingPositions));
        capturedPieces = {
            white: [...snap.capturedPieces.white],
            black: [...snap.capturedPieces.black]
        };
        currentPlayer = snap.currentPlayer;
        moveCount = snap.moveCount;
        moveHistoryList = JSON.parse(JSON.stringify(snap.moveHistoryList));
        // restore clock state
        whiteTimeMs = snap.whiteTimeMs;
        blackTimeMs = snap.blackTimeMs;
        timerEnabled = snap.timerEnabled;
        timerStarted = snap.timerStarted;
        activeClock = snap.activeClock;
        selectedTimeMinutes = snap.selectedTimeMinutes || selectedTimeMinutes;
    
        // update UI and timers
        updateCapturedUI();
        updateHistoryUI();
        updateClockDisplays();
        showOrHideClocks();
    
        stopTimerInterval();
        if (timerEnabled && timerStarted && gameActive) {
            // resume ticking if it was started previously
            lastTick = Date.now();
            startTimerInterval();
        }
    
        gameActive = true;
        turnIndicator.textContent = `${capitalize(currentPlayer)}'s Turn`;
        gameStatus.textContent = `Game in progress`;
        createBoard();
    }
    

    function newGame() {
        boardState = JSON.parse(JSON.stringify(initialBoard));
        currentPlayer = "white";
        gameActive = true;
        selectedSquare = null;
        moveHistoryList = [];
        moveCount = 0;
        undoStack.length = 0;
        castlingRights = { wK: true, wQ: true, bK: true, bQ: true };
        enPassantTarget = null;
        kingPositions = { white: { row: 7, col: 4 }, black: { row: 0, col: 4 } };
        capturedPieces = { white: [], black: [] };
    
        // Timer reset: keep selectedTimeMinutes; if timerEnabled is true keep it enabled, else hide clocks
        if (timerEnabled) {
            whiteTimeMs = blackTimeMs = selectedTimeMinutes * 60 * 1000;
        } else {
            whiteTimeMs = blackTimeMs = 0;
        }
        timerStarted = false;
        activeClock = null;
        stopTimerInterval();
        updateCapturedUI();
        updateHistoryUI();
        updateClockDisplays();
        showOrHideClocks();
    
        turnIndicator.textContent = `White's Turn`;
        gameStatus.textContent = `Game in progress`;
        createBoard();
    }
    
    function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    // -------------------------
    // MINIMAX AI (simple eval)
    // -------------------------
    function evaluateBoard(board) {
        const values = {
            pawn: 100, knight: 320, bishop: 330, rook: 500, queen: 900, king: 20000
        };
        let score = 0;
        for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
            const p = board[r][c];
            if (!p) continue;
            const key = p.replace("white-","").replace("black-","");
            const val = values[key] || 0;
            if (p.startsWith("white")) score -= val;
            else score += val;
        }
        return score;
    }

    function minimaxRoot(depth, board, maximizing=true) {
        const moves = generateAllLegalMoves(board, "black");
        let bestVal = -Infinity, bestMove = null;
        for (let mv of moves) {
            const clone = cloneBoard(board);
            applyMoveOnBoard(clone, mv, "black", false);
            const val = minimax(depth-1, clone, false);
            if (val > bestVal) { bestVal = val; bestMove = mv; }
        }
        return bestMove;
    }

    function minimax(depth, board, maximizing) {
        if (depth===0) return evaluateBoard(board);
        const color = maximizing ? "black" : "white";
        const moves = generateAllLegalMoves(board, color);
        if (moves.length===0) return evaluateBoard(board);

        if (maximizing) {
            let best = -Infinity;
            for (let mv of moves) {
                const clone = cloneBoard(board);
                applyMoveOnBoard(clone, mv, color, false);
                best = Math.max(best, minimax(depth-1, clone, false));
            }
            return best;
        } else {
            let best = Infinity;
            for (let mv of moves) {
                const clone = cloneBoard(board);
                applyMoveOnBoard(clone, mv, color, false);
                best = Math.min(best, minimax(depth-1, clone, true));
            }
            return best;
        }
    }

    function aiMove() {
        const depth = 3; // change for difficulty
        const best = minimaxRoot(depth, boardState, true);
        if (best) doMove(best);
    }

    // -------------------------
    // MODE BUTTONS & INIT
    // -------------------------
    const playComputerBtn = document.getElementById('playComputer');
    const playHumanBtn = document.getElementById('playHuman');

    playComputerBtn.addEventListener('click', () => {
        if (!confirm("Start Computer Mode? Game will restart.")) return;
        gameMode = "computer";
        const m = parseInt(prompt("Time per player in minutes? (10 / 20 / 30). Enter 0 for no clock.", "10"), 10);
        if (isNaN(m) || m <= 0) {
            // disable timer
            timerEnabled = false;
        } else {
            enableTimerWithMinutes(m);
        }
        newGame();
    });
    
    playHumanBtn.addEventListener('click', () => {
        if (!confirm("Start Multiplayer (local) Mode? Game will restart.")) return;
        gameMode = "human";
        const m = parseInt(prompt("Time per player in minutes? (10 / 20 / 30). Enter 0 for no clock.", "0"), 10);
        if (isNaN(m) || m <= 0) {
            timerEnabled = false;
        } else {
            enableTimerWithMinutes(m);
        }
        newGame();
    });
    

}); // DOMContentLoaded
