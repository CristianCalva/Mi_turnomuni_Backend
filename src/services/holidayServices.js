// C:\Mi_turnomuni_backend\services\holidayService.js
const axios = require('axios');

const HOLIDAY_API = process.env.HOLIDAY_API_BASE;
const COUNTRY = process.env.HOLIDAY_API_COUNTRY;
const YEAR = process.env.HOLIDAY_API_YEAR;

const getEcuadorHolidays = async () => {
  try {
    const response = await axios.get(`${HOLIDAY_API}/publicholidays/${YEAR}/${COUNTRY}`, {
      timeout: 10000,
      headers: { 'User-Agent': 'Mi_Appmovil/1.0' }
    });

    if (!Array.isArray(response.data)) {
      throw new Error('Formato de respuesta inesperado');
    }

    const normalizedHolidays = response.data.map(holiday => ({
      id: `${holiday.date}-${holiday.countryCode}`,
      fecha: holiday.date,
      nombreLocal: holiday.localName,
      nombreIngles: holiday.name,
      esNacional: holiday.global,
      tipo: holiday.types?.[0] || 'Public',
      afectaAgendamientos: holiday.types?.includes('Public') || holiday.types?.includes('Authorities')
    }));

    return {
      success: true,
      data: normalizedHolidays,
      meta: {
        total: normalizedHolidays.length,
        anio: YEAR,
        pais: COUNTRY,
        actualizado: new Date().toISOString()
      }
    };

  } catch (error) {
    console.error('❌ Error al obtener feriados:', error.message);
    
    if (error.code === 'ECONNABORTED') {
      throw { status: 504, message: 'Timeout al conectar con API externa' };
    }
    if (error.response?.status >= 400 && error.response?.status < 500) {
      throw { status: 400, message: 'Datos inválidos desde API externa' };
    }
    if (error.response?.status >= 500) {
      throw { status: 502, message: 'Error en servidor de feriados' };
    }
    
    throw { status: 500, message: 'Error interno procesando feriados' };
  }
};

module.exports = { getEcuadorHolidays };