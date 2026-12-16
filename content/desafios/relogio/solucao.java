import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int total = sc.nextInt();
        int horas = total / 3600;
        int resto = total % 3600;          // segundos que sobram depois das horas
        int minutos = resto / 60;
        int segundos = resto % 60;
        System.out.printf("Tempo: %02d:%02d:%02d%n", horas, minutos, segundos);
    }
}
