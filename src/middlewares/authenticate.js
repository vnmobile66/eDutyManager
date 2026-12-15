'use strict';
const AppError=require('../utils/AppError');
function createAuthenticate({authService,User}) { return async (req,res,next)=>{try{const h=req.get('authorization');if(!h||!/^Bearer\s+\S+$/.test(h))throw new AppError('Authentication is required',401,'AUTH_REQUIRED');const p=authService.verifyToken(h.slice(7));const u=await User.findById(p.sub);if(!u||!u.isActive||u.authVersion!==p.authVersion)throw new AppError('Invalid authentication session',401,'AUTH_INVALID');req.user=u;next();}catch(e){if(e.isOperational)return next(e);return next(new AppError('Invalid authentication token',401,'AUTH_INVALID'));}};}
module.exports={createAuthenticate};
