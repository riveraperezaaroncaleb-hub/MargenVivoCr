'use strict';

const { ejecutarDiagnostico } = require('../services/agents/ag07MargenesService');
const { handleSequelizeError } = require('../utils/handleError');

exports.diagnostico = async (req, res) => {
  try {
    const resultado = await ejecutarDiagnostico({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
