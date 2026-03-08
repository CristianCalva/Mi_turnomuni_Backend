// C:\Mi_turnomuni_backend\src\services\emailService.js
const { emailQueueService } = require('../queues/emailQueue');

class EmailService {
  /**
   * Encola un email para envío asíncrono
   * @param {Object} emailData - Datos del email
   * @param {string} emailData.to - Destinatario
   * @param {string} emailData.subject - Asunto
   * @param {string} emailData.body - Cuerpo del mensaje
   * @param {string} emailData.template - Plantilla opcional
   */
  async sendEmail(emailData) {
    try {
      // Validar datos mínimos
      if (!emailData.to || !emailData.subject) {
        throw new Error('Email y asunto son requeridos');
      }

      // Encolar el trabajo (no se envía inmediatamente)
      const job = await emailQueueService.addEmail({
        to: emailData.to,
        subject: emailData.subject,
        body: emailData.body,
        template: emailData.template || 'default',
        sentAt: new Date().toISOString()
      });

      console.log('📧 Email encolado:', job);

      return {
        success: true,
        jobId: job.jobId,
        status: 'queued',
        message: 'Email encolado para envío asíncrono'
      };
    } catch (error) {
      console.error('❌ Error al encolar email:', error.message);
      throw error;
    }
  }

  /**
   * Envía email de confirmación de turno
   * @param {Object} turno - Datos del turno
   * @param {Object} usuario - Datos del usuario
   */
  async sendTurnoConfirmacion(turno, usuario) {
    return await this.sendEmail({
      to: usuario.email,
      subject: '✅ Confirmación de Turno - Mi_Appmovil',
      body: `
        Hola ${usuario.nombre},
        
        Su turno ha sido agendado exitosamente:
        
        📅 Fecha: ${turno.fecha}
        🕐 Hora: ${turno.hora}
        🏢 Servicio: ${turno.servicio_nombre || 'Trámite Municipal'}
        
        Por favor llegue 10 minutos antes.
        
        Gracias por usar Mi_Appmovil.
      `,
      template: 'turno-confirmacion'
    });
  }

  /**
   * Envía email de recordatorio de turno (24h antes)
   * @param {Object} turno - Datos del turno
   * @param {Object} usuario - Datos del usuario
   */
  async sendTurnoRecordatorio(turno, usuario) {
    return await this.sendEmail({
      to: usuario.email,
      subject: '⏰ Recordatorio de Turno - Mañana',
      body: `
        Hola ${usuario.nombre},
        
        Le recordamos su turno programado para mañana:
        
        📅 Fecha: ${turno.fecha}
        🕐 Hora: ${turno.hora}
        🏢 Servicio: ${turno.servicio_nombre || 'Trámite Municipal'}
        
        No olvide traer su documento de identidad.
        
        Mi_Appmovil - Municipio
      `,
      template: 'turno-recordatorio'
    });
  }

  /**
   * Envía email de cancelación de turno
   * @param {Object} turno - Datos del turno
   * @param {Object} usuario - Datos del usuario
   * @param {string} motivo - Motivo de cancelación
   */
  async sendTurnoCancelacion(turno, usuario, motivo) {
    return await this.sendEmail({
      to: usuario.email,
      subject: '❌ Cancelación de Turno',
      body: `
        Hola ${usuario.nombre},
        
        Su turno ha sido cancelado:
        
        📅 Fecha: ${turno.fecha}
        🕐 Hora: ${turno.hora}
        📝 Motivo: ${motivo}
        
        Puede agendar un nuevo turno en Mi_Appmovil.
        
        Disculpe las molestias.
      `,
      template: 'turno-cancelacion'
    });
  }

  /**
   * Envía email de reporte listo (desde job queue)
   * @param {string} email - Destinatario
   * @param {string} reporteUrl - URL de descarga del reporte
   * @param {string} tipoReporte - Tipo de reporte generado
   */
  async sendReporteListo(email, reporteUrl, tipoReporte) {
    return await this.sendEmail({
      to: email,
      subject: '📊 Reporte Generado - Disponible para descarga',
      body: `
        Su reporte ha sido generado exitosamente:
        
        📋 Tipo: ${tipoReporte}
        🔗 Descarga: ${reporteUrl}
        
        El enlace estará disponible por 7 días.
        
        Mi_Appmovil - Municipio
      `,
      template: 'reporte-listo'
    });
  }

  /**
   * Verifica el estado de un email encolado
   * @param {string} jobId - ID del trabajo en la cola
   */
  async getEmailStatus(jobId) {
    return await emailQueueService.getJobStatus(jobId);
  }
}

module.exports = new EmailService();